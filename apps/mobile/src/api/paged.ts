import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from './client';

const PAGE_SIZE = 20;

// A list that loads older items as the person scrolls down.
export function usePagedList(queryKey: string[], path: string, params: Record<string, string> = {}, enabled = true) {
  const query = useInfiniteQuery({
    queryKey,
    enabled,
    queryFn: async ({ pageParam }) => (await api.get(path, { params: { ...params, page: pageParam, limit: PAGE_SIZE } })).data as any[],
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => (lastPage.length === PAGE_SIZE ? allPages.length + 1 : undefined),
    // New items push older ones onto the next page, so the same one can arrive twice.
    select: (data) => [...new Map(data.pages.flat().map((item) => [item.id, item])).values()],
  });
  return {
    ...query,
    // Spread onto a FlatList.
    listProps: {
      onEndReachedThreshold: 0.6,
      onEndReached: () => {
        if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
      },
      onRefresh: () => { query.refetch(); },
      refreshing: query.isRefetching && !query.isFetchingNextPage,
    },
  };
}
