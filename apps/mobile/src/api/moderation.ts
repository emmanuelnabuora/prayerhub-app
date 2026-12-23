import { useMutation } from '@tanstack/react-query';
import { api } from './client';

export type ReportTarget = 'user' | 'prayer_request' | 'comment' | 'message' | 'room' | 'post' | 'testimony' | 'group_post';

export function useCreateReport() {
  return useMutation({
    mutationFn: async (report: {
      targetType: ReportTarget;
      targetId: string;
      reason: string;
    }) => (await api.post('/reports', report)).data,
  });
}
