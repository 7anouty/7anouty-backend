import { Injectable } from '@nestjs/common';
import { prisma } from '../prisma.client';

@Injectable()
export class PushService {
  async sendOffreNotification(titreOffre: string, idOffre: string) {
    try {
      // Get all clients with stored Expo push tokens
      const clients = await prisma.client.findMany({
        where: {
          expoPushToken: {
            not: null,
          },
        },
        select: { expoPushToken: true },
      });

      if (clients.length === 0) {
        return; // No clients to notify
      }

      // Prepare push tokens
      const pushTokens = clients
        .map((c) => c.expoPushToken)
        .filter((token) => token !== null);

      if (pushTokens.length === 0) {
        return;
      }

      // Send to Expo Push API
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: pushTokens,
          sound: 'default',
          title: 'Nouvelle Offre',
          body: titreOffre,
          data: {
            offreId: idOffre,
            url: `/offres/${idOffre}`,
          },
          channelId: 'default',
          priority: 'high',
        }),
      });

      if (!response.ok) {
        console.error('Failed to send push notification:', await response.text());
      }
    } catch (error) {
      console.error('Push notification error:', error);
      // Silently fail — never interrupt the main request
    }
  }
}