import { ActivityLog, AutomationConfig, UserProfile } from "../types";

// Helper to extract URN from URL
export const extractUrnFromUrl = (url: string): string | null => {
  const urnMatch = url.match(/urn:li:activity:([0-9]+)/);
  if (urnMatch && urnMatch[1]) {
    return `urn:li:activity:${urnMatch[1]}`;
  }

  const activityMatch = url.match(/activity-([0-9]+)/);
  if (activityMatch && activityMatch[1]) {
    return `urn:li:activity:${activityMatch[1]}`;
  }
  
  return null;
};

const replacePlaceholders = (text: string, fullName: string) => {
  const firstName = fullName.split(' ')[0] || 'there';
  return text.replace(/{firstName}/g, firstName).replace(/{name}/g, fullName);
};

// List of CORS proxies
// IMPORTANT: 'allorigins.win' strips Authorization headers, so it cannot be used for the LinkedIn API.
// We must use proxies that forward headers like corsproxy.io or cors-anywhere.
const PROXY_PROVIDERS = [
  (url: string) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
  // Fallback (Requires user to enable temp access via button on their site if using the public demo)
  (url: string) => `https://cors-anywhere.herokuapp.com/${url}`,
];

// Helper to try fetch with multiple proxies
const fetchWithRetry = async (url: string, options: RequestInit) => {
  let lastError: any;

  for (const createProxyUrl of PROXY_PROVIDERS) {
    try {
      const proxiedUrl = createProxyUrl(url);
      
      // Ensure we request JSON for API calls
      const newOptions = { 
        ...options,
        headers: {
            ...options.headers,
            'X-Requested-With': 'XMLHttpRequest' // Helps with some proxies
        }
      };

      const response = await fetch(proxiedUrl, newOptions);
      
      if (!response.ok) {
        // If 403/401 from LinkedIn, don't retry proxy, it's an auth issue
        // But if it's 404/500 it might be the proxy failing OR the target failing.
        // We'll trust that 401/403 is definitely LinkedIn.
        if (response.status === 401 || response.status === 403) {
           const errText = await response.text();
           console.error("LinkedIn Auth Error:", errText);
           throw new Error(`LinkedIn API Error: ${response.status}`);
        }
        
        throw new Error(`Proxy/Target Error: ${response.status}`);
      }

      return await response.json();
    } catch (e: any) {
      console.warn(`Proxy attempt failed for ${url}:`, e.message);
      lastError = e;
      // Continue to next proxy
    }
  }
  
  throw lastError || new Error("All proxies failed to connect to LinkedIn API");
};

// API Call Wrapper
const callLinkedIn = async (endpoint: string, token: string, method = 'GET', body: any = null) => {
  const headers: HeadersInit = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'X-Restli-Protocol-Version': '2.0.0'
  };

  const config: RequestInit = {
    method,
    headers,
  };

  if (body) {
    config.body = JSON.stringify(body);
  }

  const targetUrl = `https://api.linkedin.com/v2/${endpoint}`;
  
  try {
    return await fetchWithRetry(targetUrl, config);
  } catch (error: any) {
    console.error(`LinkedIn API Error (${endpoint}):`, error);
    if (error.message.includes('403')) {
        throw new Error("Permission Denied (403) - Check Token Scopes");
    }
    throw error;
  }
};

export const fetchUserProfile = async (token: string): Promise<UserProfile> => {
  try {
    // Attempt OIDC UserInfo endpoint
    const targetUrl = 'https://api.linkedin.com/v2/userinfo';
    const data = await fetchWithRetry(targetUrl, {
         headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!data) throw new Error("No data returned from profile fetch");

    return {
      name: data.name || "LinkedIn User",
      headline: data.email || "Connected via OpenID",
      avatarUrl: data.picture || "https://cdn-icons-png.flaticon.com/512/174/174857.png",
      isConnected: true,
      accessToken: token,
      id: `urn:li:person:${data.sub}`
    };

  } catch (error) {
    console.warn("OIDC fetch failed, trying legacy 'me' endpoint...", error);
    
    try {
        const data = await callLinkedIn('me?projection=(id,localizedFirstName,localizedLastName,profilePicture(displayImage~:playableStreams))', token);
        const avatar = data.profilePicture?.['displayImage~']?.elements?.[0]?.identifiers?.[0]?.identifier || 
                       "https://cdn-icons-png.flaticon.com/512/174/174857.png";

        return {
          name: `${data.localizedFirstName} ${data.localizedLastName}`,
          headline: "LinkedIn User", 
          avatarUrl: avatar,
          isConnected: true,
          accessToken: token,
          id: `urn:li:person:${data.id}`
        };
    } catch (legacyError) {
        throw new Error("Could not fetch profile. Please check your token and internet connection.");
    }
  }
};

export const runAutomations = async (
  automations: AutomationConfig[], 
  user: UserProfile
): Promise<{ logs: ActivityLog[], updatedAutomations: AutomationConfig[] }> => {
  if (!user.accessToken || !user.id) {
    throw new Error("User not authenticated");
  }

  const newLogs: ActivityLog[] = [];
  const updatedAutomations = [...automations];

  for (let i = 0; i < updatedAutomations.length; i++) {
    const auto = updatedAutomations[i];
    
    if (auto.status !== 'ACTIVE') continue;

    const postUrn = extractUrnFromUrl(auto.postUrl);
    if (!postUrn) {
      console.warn(`Invalid URL for automation ${auto.id}`);
      continue;
    }

    try {
      // 1. Fetch Comments
      const commentsData = await callLinkedIn(
        `socialActions/${encodeURIComponent(postUrn)}/comments?q=parent&parent=${encodeURIComponent(postUrn)}&count=10&sort=NEWEST`, 
        user.accessToken
      );

      const comments = commentsData.elements || [];

      for (const comment of comments) {
        // Skip if we already replied
        if (auto.repliedCommentIds.includes(comment.urn)) continue;

        // Skip if comment is by us
        if (comment.actor === user.id) continue;

        const authorUrn = comment.actor;
        let authorName = "Professional"; 
        
        const randomReplyTemplate = auto.replyTemplates[Math.floor(Math.random() * auto.replyTemplates.length)];
        const randomDmTemplate = auto.dmTemplates[Math.floor(Math.random() * auto.dmTemplates.length)];
        
        const replyText = replacePlaceholders(randomReplyTemplate.text, authorName);
        const dmText = replacePlaceholders(randomDmTemplate.text, authorName);

        // 2. Post Reply
        await callLinkedIn(
          `socialActions/${encodeURIComponent(postUrn)}/comments`,
          user.accessToken,
          'POST',
          {
            actor: user.id,
            object: postUrn,
            parentComment: comment.urn,
            message: { text: replyText }
          }
        );

        newLogs.push({
          id: crypto.randomUUID(),
          automationId: auto.id,
          type: 'REPLY',
          targetUser: authorName,
          content: replyText,
          timestamp: Date.now()
        });

        auto.stats.repliesSent++;
        auto.repliedCommentIds.push(comment.urn);

        // 3. Send DM (Best Effort)
        try {
          await callLinkedIn(
            'messages',
            user.accessToken,
            'POST',
            {
              recipients: [authorUrn],
              subject: "Following up",
              body: dmText,
              messageType: "MEMBER_TO_MEMBER"
            }
          );
           
          newLogs.push({
            id: crypto.randomUUID(),
            automationId: auto.id,
            type: 'DM',
            targetUser: authorName,
            content: dmText,
            timestamp: Date.now()
          });
          auto.stats.dmsSent++;
        } catch (dmErr: any) {
           console.warn("DM failed (expected for non-connections):", dmErr.message);
        }
      }
    } catch (e: any) {
      console.error(`Error processing automation ${auto.id}:`, e);
    }
  }

  return { logs: newLogs, updatedAutomations };
};