import { Alert, Share } from 'react-native';
import { api } from '../api/client';
import { errorText } from '../api/errors';

// Opens the phone's own share menu (WhatsApp, text, email...) with the group's link.
export async function shareInvite(group: { id: string; name: string }) {
  try {
    const { data } = await api.get(`/groups/${group.id}/invite-link`);
    await Share.share({
      title: `Join ${group.name} on PrayerHub`,
      message: `Join my group "${group.name}" on PrayerHub: ${data.url}`,
    });
  } catch (error) {
    Alert.alert("Couldn't share the invite link", errorText(error));
  }
}
