import { Alert } from 'react-native';
import { api } from '../api/client';
import { errorText } from '../api/errors';
import { roomLink } from './inviteLinks';
import { openInviteSheet } from './inviteSheet';

export async function shareInvite(group: { id: string; name: string }) {
  try {
    const { data } = await api.get(`/groups/${group.id}/invite-link`);
    openInviteSheet({
      title: `Invite to ${group.name}`,
      message: `Join my group "${group.name}" on PrayerHub: ${data.url}`,
    });
  } catch (error) {
    Alert.alert("Couldn't get the invite link", errorText(error));
  }
}

export function shareRoom(room: { id: string; title: string }) {
  openInviteSheet({
    title: `Invite to ${room.title}`,
    message: `Come and pray with me now in "${room.title}" on PrayerHub: ${roomLink(room.id)}`,
  });
}

export function inviteFriends() {
  openInviteSheet({
    title: 'Invite friends to PrayerHub',
    message: 'Join me on PrayerHub, where we can share prayer requests and pray together: https://prayerhub.io',
  });
}
