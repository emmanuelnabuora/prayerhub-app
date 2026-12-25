import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { usePagedList } from './paged';

export function usePrayerFeed() {
  return usePagedList(['prayers', 'feed'], '/prayers');
}

// Requests shared in one group (members only).
export function useGroupPrayers(groupId: string, enabled: boolean) {
  return usePagedList(['prayers', 'feed', 'group', groupId], '/prayers', { groupId }, enabled);
}

// A few requests for Home that you have not prayed for yet.
export function usePrayersNeedingPrayer() {
  return usePagedList(['prayers', 'feed', 'needing'], '/prayers/needing-prayer');
}

// What one person has posted that you are allowed to see.
export function useUserPrayers(userId: string) {
  return usePagedList(['prayers', 'feed', 'user', userId], '/prayers', { authorId: userId });
}

export function useCreatePrayerRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (request: { title: string; description: string; visibility: string; groupId?: string }) =>
      (await api.post('/prayers', request)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prayers', 'feed'] });
      queryClient.invalidateQueries({ queryKey: ['groups', 'activity'] });
      queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });
}

// Changes every loaded copy of matching prayer requests: in the feed's pages and
// on the request's own screen.
export function patchPrayers(queryClient: QueryClient, matches: (prayer: any) => boolean, change: (prayer: any) => any) {
  const patch = (prayer: any) => (matches(prayer) ? change(prayer) : prayer);
  queryClient.setQueriesData({ queryKey: ['prayers', 'feed'] }, (data: any) =>
    data && { ...data, pages: data.pages.map((page: any[]) => page.map(patch)) });
  queryClient.setQueriesData({ queryKey: ['prayers', 'one'] }, (data: any) => data && patch(data));
}

// Shows the change straight away, then settles on what the server says.
function usePrayerAction(send: (prayer: any) => Promise<any>, change: (prayer: any) => any) {
  const queryClient = useQueryClient();
  const put = (id: string, next: (prayer: any) => any) => patchPrayers(queryClient, (p) => p.id === id, next);
  return useMutation({
    mutationFn: send,
    onMutate: async (prayer: any) => {
      await queryClient.cancelQueries({ queryKey: ['prayers'] });
      put(prayer.id, change);
    },
    onSuccess: (saved, prayer) => put(prayer.id, () => saved),
    onError: (_error, prayer) => put(prayer.id, () => prayer),
  });
}

export function useMarkPrayed() {
  return usePrayerAction(
    async (prayer) => (await api.post(`/prayers/${prayer.id}/pray`)).data,
    (p) => ({ ...p, viewerHasPrayed: true, prayedCount: p.prayedCount + 1 }),
  );
}

// The server's copy replaces every loaded one.
function useAnswered<T>(send: (vars: T) => Promise<any>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (saved) => {
      patchPrayers(queryClient, (p) => p.id === saved.id, () => saved);
      queryClient.invalidateQueries({ queryKey: ['testimonies'] });
    },
  });
}

export function useMarkAnsweredPrayer() {
  return useAnswered(async ({ id, ...answer }: { id: string; note: string; shareTestimony: boolean }) =>
    (await api.post(`/prayers/${id}/answered`, answer)).data);
}

export function useUnmarkAnsweredPrayer() {
  return useAnswered(async (id: string) => (await api.delete(`/prayers/${id}/answered`)).data);
}

export function useToggleLike() {
  return usePrayerAction(
    async (prayer) => (prayer.viewerHasLiked ? await api.delete(`/prayers/${prayer.id}/like`) : await api.post(`/prayers/${prayer.id}/like`)).data,
    (p) => ({ ...p, viewerHasLiked: !p.viewerHasLiked, likeCount: p.likeCount + (p.viewerHasLiked ? -1 : 1) }),
  );
}

export function usePrayer(prayerId: string) {
  return useQuery({
    queryKey: ['prayers', 'one', prayerId],
    queryFn: async () => (await api.get(`/prayers/${prayerId}`)).data,
  });
}

export function usePrayerComments(prayerId: string) {
  return useQuery({
    queryKey: ['prayers', 'comments', prayerId],
    queryFn: async () => (await api.get(`/prayers/${prayerId}/comments`)).data,
    refetchInterval: 20000, // Replies appear while someone is reading.
  });
}

function useCommentAction<T>(prayerId: string, send: (vars: T) => Promise<any>, countChange: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: async () => {
      patchPrayers(queryClient, (p) => p.id === prayerId, (p) => ({ ...p, commentCount: Math.max(0, p.commentCount + countChange) }));
      await queryClient.invalidateQueries({ queryKey: ['prayers', 'comments', prayerId] });
    },
  });
}

export function useAddComment(prayerId: string) {
  return useCommentAction(prayerId, async (body: string) => (await api.post(`/prayers/${prayerId}/comments`, { body })).data, 1);
}

export function useDeleteComment(prayerId: string) {
  return useCommentAction(prayerId, async (commentId: string) => (await api.delete(`/prayers/${prayerId}/comments/${commentId}`)).data, -1);
}
