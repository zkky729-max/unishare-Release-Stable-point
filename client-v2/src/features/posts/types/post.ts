
// =====================================================
// Audience Types
// =====================================================

export type AudienceType =
  | "public"
  | "university"
  | "faculty"
  | "specialty"
  | "level"
  | "semester"
  | "module";

// =====================================================
// Academic Post Types
// =====================================================

export type AcademicPostType =
  | "lesson"
  | "summary"
  | "exam"
  | "research_discussion";

// =====================================================
// Create Post Input
// =====================================================

export interface CreatePostInput {
  content: string;

  image?: File | null;
  images?: File[];
  pdf?: File | null;

  audienceType: AudienceType;

  academicType?: AcademicPostType | null;

  subjectName?: string | null;
  teacherName?: string | null;
  academicYear?: string | null;

  // الدرس المرتبط بالملخص أو الامتحان
  lessonId?: string | null;

  universityId?: string | null;
  facultyId?: string | null;
  specialtyId?: string | null;
  levelId?: string | null;
  semesterId?: string | null;
  moduleId?: string | null;
}

// =====================================================
// Post Author
// =====================================================

export interface PostAuthor {
  id: string;
  name: string;
  avatar?: string;
  role?: string;
}

// =====================================================
// Post
// =====================================================

export interface Post {
  id: string;
  content: string;

  author: PostAuthor;

  image?: string;
  images_urls?: string[];

  pdf?: string;
  pdf_url?: string;
  pdf_name?: string | null;

  audienceType?: AudienceType;

  academicType?: AcademicPostType | null;

  subjectName?: string | null;
  teacherName?: string | null;
  academicYear?: string | null;

  // الدرس المرتبط بالمنشور
  lessonId?: string | null;

  universityId?: string | null;
  facultyId?: string | null;
  facultyName?: string | null;
  specialtyId?: string | null;
  levelId?: string | null;
  semesterId?: string | null;
  semesterName?: string | null;
  moduleId?: string | null;
  moduleName?: string | null;

  likes: number;
  likedByMe: boolean;
  comments: number;
  shares: number;

  createdAt: string;
  isOwner: boolean;
}
