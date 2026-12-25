import { Alert, Linking } from 'react-native';
import { NotAllowed } from './reminder';

// Android stops asking after someone says no, so point them to where they can change it.
export function explainReminderProblem(error: unknown) {
  if (error instanceof NotAllowed) {
    Alert.alert('Notifications are off', 'To get a daily verse, allow notifications for PrayerHub in your phone settings.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open Settings', onPress: () => { Linking.openSettings(); } },
    ]);
  } else {
    Alert.alert("Couldn't set your daily verse", 'Please try again.');
  }
}
