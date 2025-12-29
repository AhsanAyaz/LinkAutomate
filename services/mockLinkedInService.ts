import { ActivityLog, AutomationConfig } from "../types";

// Simulated "new comments" that appear when we "check for updates"
const MOCK_USERS = [
  "Sarah Jenkins", "Michael Chen", "David Miller", "Jessica Wu", "Robert Fox"
];

const replacePlaceholders = (text: string, fullName: string) => {
  const firstName = fullName.split(' ')[0];
  return text.replace(/{firstName}/g, firstName).replace(/{name}/g, fullName);
};

export const checkForNewComments = async (automations: AutomationConfig[]): Promise<ActivityLog[]> => {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 1500));

  const newLogs: ActivityLog[] = [];

  automations.forEach(auto => {
    if (auto.status === 'ACTIVE' && Math.random() > 0.5) {
      // 50% chance to find a "new comment" on an active automation
      const user = MOCK_USERS[Math.floor(Math.random() * MOCK_USERS.length)];
      
      const randomReplyTemplate = auto.replyTemplates[Math.floor(Math.random() * auto.replyTemplates.length)];
      const randomDmTemplate = auto.dmTemplates[Math.floor(Math.random() * auto.dmTemplates.length)];
      
      const replyContent = replacePlaceholders(randomReplyTemplate.text, user);
      const dmContent = replacePlaceholders(randomDmTemplate.text, user);

      // Log the Reply
      newLogs.push({
        id: crypto.randomUUID(),
        automationId: auto.id,
        type: 'REPLY',
        targetUser: user,
        content: replyContent,
        timestamp: Date.now()
      });

      // Log the DM
      newLogs.push({
        id: crypto.randomUUID(),
        automationId: auto.id,
        type: 'DM',
        targetUser: user,
        content: dmContent,
        timestamp: Date.now() + 1000 // DM sent slightly after
      });
    }
  });

  return newLogs;
};