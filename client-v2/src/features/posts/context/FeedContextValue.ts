
import { createContext } from "react";
import type { Dispatch, SetStateAction } from "react";

import type {
  Post,
  AudienceType,
  AcademicPostType,
} from "../types/post";

import type { FeedFilter } from "../types/feed";

export type CreatePostInput = {
  content: string;
  images?: File[];
  pdf?: File | null;
  audienceType: AudienceType;
  academicType?: AcademicPostType;
  subjectId?: string;
  subjectName?: string;
  lessonId?: string | null;
  lessonTitle?: string | null;
  teacherName?: string;
  academicYear?: string;
  universityId?: string;
  facultyId?: string;
  specialtyId?: string;
  levelId?: string;
  semesterId?: string;
  moduleId?: string;
};

export type UpdatePostInput = {
  id: string;
  content: string;
};

export type FeedContextType = {
  posts: Post[];
  setPosts: Dispatch<SetStateAction<Post[]>>;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  activeFilter: FeedFilter;
  setActiveFilter: Dispatch<SetStateAction<FeedFilter>>;
  createPost: (input: CreatePostInput) => Promise<void>;
  updatePost: (input: UpdatePostInput) => Promise<void>;
  deletePost: (id: string) => Promise<void>;
  toggleLike: (
    postId: string,
    likedByMe: boolean
  ) => Promise<void>;
};

export const FeedContext =
  createContext<FeedContextType | undefined>(undefined);

export type { FeedFilter };
