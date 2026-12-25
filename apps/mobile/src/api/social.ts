import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { usePagedList } from './paged';
import { patchPrayers } from './prayers';

export function useFeed() {
  return usePagedList(['feed'], '/feed');
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (post: { type: string; body?: string; scriptureReference?: string; mediaAssetId?: string; groupId?: string }) =>
      (await api.post('/feed', post)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed'] }),
  });
}

export function useReactToPost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { postId: string; type: 'amen' | 'pray' | 'encourage' }) =>
      (await api.post(`/feed/${vars.postId}/react`, { type: vars.type })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed'] }),
  });
}

export function useTestimonies() {
  return usePagedList(['testimonies'], '/testimonies');
}

export function useCreateTestimony() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (testimony: { category: string; body?: string; mediaType: string; mediaAssetId?: string }) =>
      (await api.post('/testimonies', testimony)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['testimonies'] }),
  });
}

export function useReactToTestimony() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { testimonyId: string; type: 'amen' | 'encourage' }) =>
      (await api.post(`/testimonies/${vars.testimonyId}/react`, { type: vars.type })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['testimonies'] }),
  });
}

// Audio-post upload flow: get a signed URL, PUT the recorded file straight to
// storage, then confirm — mirrors apps/api/src/media exactly, so the API server
// never touches the audio bytes.
export function useRequestUpload() {
  return useMutation({
    mutationFn: async (vars: { mediaType: 'audio' | 'image' | 'video'; contentType: string }) =>
      (await api.post('/media/upload-url', vars)).data as { mediaAssetId: string; uploadUrl: string; publicUrl: string },
  });
}

export function useConfirmUpload() {
  return useMutation({
    mutationFn: async (vars: { mediaAssetId: string; durationSeconds?: number }) =>
      (await api.post(`/media/${vars.mediaAssetId}/confirm`, { durationSeconds: vars.durationSeconds })).data,
  });
}

export function useSearchUsers(query: string) {
  return useQuery({
    queryKey: ['search', 'users', query],
    queryFn: async () => (await api.get('/users/search', { params: { q: query } })).data,
    enabled: query.length > 1,
  });
}

// Follows someone, or stops following them.
export function useSetFollowing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, follow }: { userId: string; follow: boolean }) =>
      (follow ? await api.post(`/users/${userId}/follow`) : await api.delete(`/users/${userId}/follow`)).data,
    onSuccess: (_result, { userId, follow }) => {
      patchPrayers(queryClient, (p) => p.author.id === userId, (p) => ({ ...p, author: { ...p.author, viewerFollows: follow } }));
      queryClient.setQueryData(['user', userId], (user: any) => user && user.viewerFollows !== follow
        ? { ...user, viewerFollows: follow, followerCount: (user.followerCount ?? 0) + (follow ? 1 : -1) } : user);
      queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
      queryClient.invalidateQueries({ queryKey: ['live', 'invitable'] });
    },
  });
}
