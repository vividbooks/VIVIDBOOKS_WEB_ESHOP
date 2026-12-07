import React from 'react';
import { useParams, useSearchParams, Navigate } from 'react-router';
import { useBlogPosts } from '../contexts/BlogContext';
import { BlogDetailPage } from './BlogDetailPage';
import { motion } from 'motion/react';

export function BlogDetailRoute() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const { posts, allPosts, loading } = useBlogPosts();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ repeat: Infinity, duration: 1.4 }}
          className="font-['Fenomen_Sans',sans-serif] text-[#001161]/40 text-[16px]"
        >
          {'Na\u010d\u00edt\u00e1m \u010dl\u00e1nek\u2026'}
        </motion.div>
      </div>
    );
  }

  // Koncept jde otevřít jen s tajným klíčem v adrese (?nahled=…) — posílá se ke schválení lidem mimo admin.
  const previewKey = searchParams.get('nahled');
  const post = posts.find(p => p.slug === slug)
    ?? (previewKey
      ? allPosts.find(p => p.slug === slug && Boolean(p.previewToken) && p.previewToken === previewKey)
      : undefined);
  if (!post) return <Navigate to="/blog" replace />;

  return <BlogDetailPage post={post} />;
}
