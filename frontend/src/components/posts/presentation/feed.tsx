'use client';

import { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { SearchBar } from '@/components/searchBar';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFeed, usePostActions } from '@/hooks/use-posts';
import { useCurrentUser } from '@/lib/client-utils';
import type { FeedType, PostInput } from '@/types/post';
import { PostFormDialog } from '../PostFormDialog';
import { FamilyFeedPanel } from '@/components/family/family-feed-panel';
import { PostList } from '../PostList';

type PostFilters = {
  tags: string[];
  difficulties: string[];
  timeComplexities: string[];
  q: string;
  problemNumber?: number;
};

export function PostFeed() {
  const user = useCurrentUser();
  const [feed, setFeed] = useState<FeedType>('main');
  const [filters, setFilters] = useState<PostFilters>({
    tags: [],
    difficulties: [],
    timeComplexities: [],
    q: '',
  });
  const [creating, setCreating] = useState(false);

  const query = useFeed(feed, filters);
  const posts = query.data?.pages.flatMap((page) => page.posts);
  const { create } = usePostActions();

  async function handleCreate(input: PostInput) {
    await create.mutateAsync(input);
    toast.success('Posted!');
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl items-start gap-6 p-4">
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex items-center justify-between">
          <Tabs
            value={feed}
            onValueChange={(value: string) => setFeed(value as FeedType)}
          >
            <TabsList>
              <TabsTrigger value="main">Main</TabsTrigger>
              <TabsTrigger value="following">Following</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Refresh feed"
              onClick={() => query.refetch()}
            >
              <RefreshCw className="size-4" />
            </Button>
            {user && (
              <Button onClick={() => setCreating(true)}>
                <Plus className="size-4" /> New Post
              </Button>
            )}
          </div>
        </div>

        <PostList
          posts={posts}
          isPending={query.isPending}
          isError={query.isError}
          error={query.error}
          hasNextPage={query.hasNextPage}
          isFetchingNextPage={query.isFetchingNextPage}
          onLoadMore={() => query.fetchNextPage({ throwOnError: true })}
          emptyMessage={
            feed === 'following'
              ? 'Go follow people to see their posts here.'
              : 'No posts yet.'
          }
          userId={user?.id}
        />

        <PostFormDialog
          open={creating}
          onOpenChange={setCreating}
          onSubmit={handleCreate}
        />
      </div>
      <aside className="hidden w-67.25 shrink-0 md:block">
        <div className="space-y-4">
          <FamilyFeedPanel signedIn={!!user} />
          <SearchBar onFiltersChange={setFilters} />
        </div>
      </aside>
    </div>
  );
}
