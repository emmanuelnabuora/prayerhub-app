import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';

export type Challenge = {
  id: string; plan: string; days: number; startDate: string;
  groupId: string | null; groupName: string | null; canManage: boolean;
  doneDays: number[]; othersByDay: Record<string, number>;
};

const KEY = ['challenges'];

export function useChallenges() {
  return useQuery({ queryKey: KEY, queryFn: async () => (await api.get('/challenges')).data as Challenge[] });
}

export function useStartChallenge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (challenge: { plan: string; startDate: string; groupId?: string }) =>
      (await api.post('/challenges', challenge)).data as { id: string },
    // Waits for the new list, so the challenge's own screen has something to show.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useEndChallenge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => (await api.delete(`/challenges/${id}`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

// Marks one day as prayed, or takes the mark away. Shows straight away.
export function useMarkChallengeDay() {
  const queryClient = useQueryClient();
  const patch = (id: string, day: number, done: boolean) =>
    queryClient.setQueryData(KEY, (list: Challenge[] | undefined) => list?.map((c) => (c.id !== id ? c : {
      ...c, doneDays: done ? [...c.doneDays.filter((d) => d !== day), day] : c.doneDays.filter((d) => d !== day),
    })));
  return useMutation({
    mutationFn: async ({ id, day, done }: { id: string; day: number; done: boolean }) =>
      (done ? await api.post(`/challenges/${id}/days/${day}`) : await api.delete(`/challenges/${id}/days/${day}`)).data,
    onMutate: async ({ id, day, done }) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      patch(id, day, done);
    },
    onError: (_error, { id, day, done }) => patch(id, day, !done),
  });
}
