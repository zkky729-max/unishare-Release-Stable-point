
import {
  useCallback,
  useEffect,
  useState,
} from "react";

import type { ReactNode } from "react";

import { FeedContext } from "./FeedContextValue";

import type {
  CreatePostInput,
  UpdatePostInput,
} from "./FeedContextValue";

import type { Post } from "../types/post";
import type { FeedFilter } from "../types/feed";

import { getPosts } from "../api/getPosts";

import {
  createPost as createPostApi,
} from "../api/createPost";

import {
  deletePost as deletePostApi,
} from "../api/deletePost";

import {
  updatePost as updatePostApi,
} from "../api/updatePost";

import {
  toggleLike as toggleLikeApi,
} from "../api/toggleLike";

import {
  usePostsRealtime,
} from "../realtime/usePostsRealtime";

import {
  useLikesRealtime,
} from "../realtime/useLikesRealtime";

// =====================================================
// Re-export
// =====================================================

export type {
  CreatePostInput,
  FeedFilter,
};

// =====================================================
// Provider
// =====================================================

export function FeedProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] =
    useState<FeedFilter>("all");

  // ===================================================
  // Refresh Feed
  // ===================================================

  const refresh = useCallback(
    async () => {
      try {
        setError(null);

        const data = await getPosts(activeFilter);

        console.log("FEED POSTS:", data);

        setPosts(data);
      } catch (error) {
        console.error("FEED REFRESH ERROR:", error);

        setError(
          error instanceof Error
            ? error.message
            : "تعذر تحميل المنشورات."
        );
      } finally {
        setLoading(false);
      }
    },
    [activeFilter]
  );

  // ===================================================
  // Initial Load / Filter Change
  // ===================================================

  useEffect(() => {
    setLoading(true);

    void refresh();
  }, [refresh]);

  // ===================================================
  // Posts Realtime
  // ===================================================

  usePostsRealtime(refresh);

  // ===================================================
  // Likes Realtime
  // ===================================================

  useLikesRealtime(refresh);

  // ===================================================
  // Create Post
  // ===================================================

  async function createPost(data: CreatePostInput) {
    try {
      console.log(
        "CREATING POST WITH:",
        {
          content: data.content,
          audienceType: data.audienceType,
          academicType: data.academicType,
          subjectId: data.subjectId,
          subjectName: data.subjectName,
          lessonId: data.lessonId,
          lessonTitle: data.lessonTitle,
          teacherName: data.teacherName,
          academicYear: data.academicYear,
          universityId: data.universityId,
          facultyId: data.facultyId,
          specialtyId: data.specialtyId,
          levelId: data.levelId,
          semesterId: data.semesterId,
          moduleId: data.moduleId,
        }
      );

      await createPostApi({
        content: data.content,
        images: data.images,
        pdf: data.pdf,
        audienceType: data.audienceType,
        academicType: data.academicType,
        subjectId: data.subjectId,
        subjectName: data.subjectName,
        lessonId: data.lessonId,
        lessonTitle: data.lessonTitle,
        teacherName: data.teacherName,
        academicYear: data.academicYear,
        universityId: data.universityId,
        facultyId: data.facultyId,
        specialtyId: data.specialtyId,
        levelId: data.levelId,
        semesterId: data.semesterId,
        moduleId: data.moduleId,
      });

      await refresh();
    } catch (error) {
      console.error(
        "CREATE POST CONTEXT ERROR:",
        error
      );

      throw error;
    }
  }

  // ===================================================
  // Update Post
  // ===================================================

  async function updatePost(data: UpdatePostInput) {
    try {
      await updatePostApi(
        data.id,
        data.content
      );

      setPosts((current) =>
        current.map((post) =>
          post.id === data.id
            ? {
                ...post,
                content: data.content,
              }
            : post
        )
      );
    } catch (error) {
      console.error("UPDATE POST ERROR:", error);
      throw error;
    }
  }

  // ===================================================
  // Delete Post
  // ===================================================

  async function deletePost(id: string) {
    try {
      await deletePostApi(id);

      setPosts((current) =>
        current.filter((post) => post.id !== id)
      );
    } catch (error) {
      console.error("DELETE POST ERROR:", error);
      throw error;
    }
  }

  // ===================================================
  // Toggle Like
  // ===================================================

  async function toggleLike(
    postId: string,
    likedByMe: boolean
  ) {
    setPosts((current) =>
      current.map((post) => {
        if (post.id !== postId) {
          return post;
        }

        return {
          ...post,
          likedByMe: !likedByMe,
          likes: !likedByMe
            ? post.likes + 1
            : Math.max(0, post.likes - 1),
        };
      })
    );

    try {
      await toggleLikeApi(
        postId,
        likedByMe
      );
    } catch (error) {
      console.error("LIKE FAILED:", error);

      await refresh();
    }
  }

  // ===================================================
  // Provider
  // ===================================================

  return (
    <FeedContext.Provider
      value={{
        posts,
        setPosts,
        loading,
        error,
        refresh,
        activeFilter,
        setActiveFilter,
        createPost,
        updatePost,
        deletePost,
        toggleLike,
      }}
    >
      {children}
    </FeedContext.Provider>
  );
}
