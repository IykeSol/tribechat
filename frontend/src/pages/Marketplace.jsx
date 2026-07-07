import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { getAllCreators } from '../services/api';
import InfiniteScroll from 'react-infinite-scroll-component';
import CreatorCard from '../components/marketplace/CreatorCard';

const Marketplace = () => {
  const { items: creators, loading, hasMore, loadMore } = useInfiniteScroll(getAllCreators, 'marketplace');

  return (
    <div>
      {/* Sticky header */}
      <div className="sticky top-14 md:top-0 bg-white/90 dark:bg-black/90 backdrop-blur px-4 py-3 border-b border-gray-200 dark:border-dark-700 z-10">
        <h1 className="text-xl font-extrabold text-gray-900 dark:text-white">Marketplace</h1>
        <p className="text-sm text-gray-500">Discover and support creators</p>
      </div>

      {loading && creators.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
        </div>
      ) : creators.length === 0 ? (
        <div className="text-center py-16 px-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No creators yet</h2>
          <p className="text-gray-500">Creators appear here once they issue keys from their Dashboard.</p>
        </div>
      ) : (
        <InfiniteScroll
          dataLength={creators.length}
          next={loadMore}
          hasMore={hasMore}
          loader={
            <div className="flex justify-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
            </div>
          }
        >
          {creators.map((creator) => (
            <CreatorCard key={creator.id || creator.wallet_address} creator={creator} />
          ))}
        </InfiniteScroll>
      )}
    </div>
  );
};

export default Marketplace;
