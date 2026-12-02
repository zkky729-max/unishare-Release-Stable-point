
import { supabase } from "../../../lib/supabaseClient";

import type {
  AudienceType,
  AcademicPostType,
} from "../types/post";

// =====================================================
// Types
// =====================================================

interface CreatePostData {
  content: string;
  images?: File[];
  pdf?: File | null;

  audienceType: AudienceType;
  academicType?: AcademicPostType | null;

  universityId?: string | null;
  facultyId?: string | null;
  specialtyId?: string | null;
  levelId?: string | null;
  semesterId?: string | null;
  moduleId?: string | null;

  subjectId?: string | null;
  subjectName?: string | null;
  lessonTitle?: string | null;
  lessonId?: string | null;

  teacherName?: string | null;
  academicYear?: string | null;
}

// =====================================================
// Create Post
// =====================================================

export async function createPost({
  content,
  images = [],
  pdf = null,

  audienceType,
  academicType = null,

  universityId = null,
  facultyId = null,
  specialtyId = null,
  levelId = null,
  semesterId = null,
  moduleId = null,

  subjectId = null,
  subjectName = null,
  lessonTitle = null,
  lessonId = null,

  teacherName = null,
  academicYear = null,
}: CreatePostData) {
  const cleanContent = content.trim();

  if (!cleanContent) {
    throw new Error("محتوى المنشور مطلوب.");
  }

  // ===================================================
  // Current User
  // ===================================================

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;

  if (!user) {
    throw new Error("يجب تسجيل الدخول أولًا.");
  }

  if (
    audienceType === "semester" &&
    !semesterId
  ) {
    throw new Error("معرف السداسي مطلوب لهذا المنشور.");
  }

  // ===================================================
  // Academic Validation
  // ===================================================

  const isLessonPost = academicType === "lesson";

  const isLinkedLessonPost =
    academicType === "summary" ||
    academicType === "exam";

  const cleanLessonTitle = lessonTitle?.trim() || "";

  if (isLessonPost) {
    if (!subjectId) {
      throw new Error("يجب اختيار المقياس الذي ينتمي إليه الدرس.");
    }

    if (!cleanLessonTitle) {
      throw new Error("عنوان الدرس مطلوب.");
    }
  }

  if (isLinkedLessonPost && !subjectId) {
    throw new Error("يجب اختيار المقياس المرتبط بهذا المحتوى.");
  }

  if (isLinkedLessonPost && !lessonId) {
    throw new Error("يجب اختيار الدرس المرتبط بهذا المحتوى.");
  }

  // ===================================================
  // Profile
  // ===================================================

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role, faculty_id, specialty_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) throw profileError;

  if (!profile) {
    throw new Error("لم يتم العثور على الملف الشخصي.");
  }

  const isAcademicPost = Boolean(academicType);

  const canPublishAcademic =
    profile.role === "admin" ||
    profile.role === "professor";

  if (isAcademicPost && !canPublishAcademic) {
    throw new Error(
      "ليس لديك صلاحية نشر المحتوى الأكاديمي. النشر متاح للإدارة والأساتذة فقط."
    );
  }

  // ===================================================
  // Semester Context
  // ===================================================

  let semesterContext: {
    id: string;
    level_id: string;
    specialty_id: string;
  } | null = null;

  if (audienceType === "semester" && semesterId) {
    const { data, error } = await supabase
      .from("semesters")
      .select(`
        id,
        level_id,
        levels!inner (
          specialty_id
        )
      `)
      .eq("id", semesterId)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error("السداسي غير موجود.");
    }

    const levelData = Array.isArray(data.levels)
      ? data.levels[0]
      : data.levels;

    const semesterSpecialtyId =
      levelData?.specialty_id ?? null;

    if (!semesterSpecialtyId) {
      throw new Error("تعذر تحديد تخصص هذا السداسي.");
    }

    semesterContext = {
      id: data.id,
      level_id: data.level_id,
      specialty_id: semesterSpecialtyId,
    };
  }

  // ===================================================
  // Academic Context
  // ===================================================

  const isSemesterPost = audienceType === "semester";

  const finalFacultyId = isSemesterPost
    ? profile.faculty_id ?? null
    : facultyId;

  const finalSpecialtyId = isSemesterPost
    ? semesterContext?.specialty_id ?? null
    : specialtyId;

  const finalLevelId = isSemesterPost
    ? semesterContext?.level_id ?? null
    : levelId;

  const finalSemesterId = isSemesterPost
    ? semesterContext?.id ?? null
    : semesterId;

  // ===================================================
  // Validate Subject / Linked Lesson
  // ===================================================

  let resolvedSubjectName = subjectName?.trim() || null;

  if (isLessonPost && subjectId) {
    const { data: subject, error } = await supabase
      .from("subjects")
      .select(`
        id,
        name,
        module_id,
        modules!inner (
          id,
          semester_id
        )
      `)
      .eq("id", subjectId)
      .maybeSingle();

    if (error) throw error;

    if (!subject) {
      throw new Error("المقياس المحدد غير موجود.");
    }

    const moduleData = Array.isArray(subject.modules)
      ? subject.modules[0]
      : subject.modules;

    if (
      finalSemesterId &&
      moduleData?.semester_id !== finalSemesterId
    ) {
      throw new Error(
        "المقياس المحدد لا ينتمي إلى السداسي المختار."
      );
    }

    resolvedSubjectName = subject.name?.trim() || null;
  }

  if (isLinkedLessonPost && lessonId) {
    const { data: linkedLesson, error } = await supabase
      .from("lessons")
      .select(`
        id,
        subject_id,
        subjects!inner (
          id,
          name,
          modules!inner (
            semester_id
          )
        )
      `)
      .eq("id", lessonId)
      .maybeSingle();

    if (error) throw error;

    if (!linkedLesson) {
      throw new Error("الدرس المحدد غير موجود.");
    }

    if (linkedLesson.subject_id !== subjectId) {
      throw new Error("الدرس المحدد لا ينتمي إلى المقياس المختار.");
    }

    const linkedSubject = Array.isArray(linkedLesson.subjects)
      ? linkedLesson.subjects[0]
      : linkedLesson.subjects;

    const linkedModule = Array.isArray(linkedSubject?.modules)
      ? linkedSubject.modules[0]
      : linkedSubject?.modules;

    if (
      finalSemesterId &&
      linkedModule?.semester_id !== finalSemesterId
    ) {
      throw new Error(
        "الدرس المحدد لا ينتمي إلى السداسي المختار."
      );
    }

    resolvedSubjectName =
      linkedSubject?.name?.trim() || resolvedSubjectName;
  }

  // ===================================================
  // Resolve University
  // ===================================================

  let resolvedUniversityId = universityId;

  if (!resolvedUniversityId && finalFacultyId) {
    const { data: faculty, error } = await supabase
      .from("faculties")
      .select("university_id")
      .eq("id", finalFacultyId)
      .maybeSingle();

    if (error) throw error;

    resolvedUniversityId =
      faculty?.university_id ?? null;
  }

  // ===================================================
  // Upload Images
  // ===================================================

  const imageUrls: string[] = [];

  for (const image of images) {
    const safeName = image.name
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9._-]/g, "");

    const imageName =
      `${user.id}/${Date.now()}-${crypto.randomUUID()}-${safeName}`;

    const { error } = await supabase.storage
      .from("posts")
      .upload(imageName, image, { upsert: false });

    if (error) throw error;

    const { data } = supabase.storage
      .from("posts")
      .getPublicUrl(imageName);

    imageUrls.push(data.publicUrl);
  }

  // ===================================================
  // Upload PDF
  // ===================================================

  let pdfUrl: string | null = null;
  let pdfName: string | null = null;

  if (pdf) {
    const safePdfName = pdf.name
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9._-]/g, "");

    const storagePdfName =
      `${user.id}/${Date.now()}-${crypto.randomUUID()}-${safePdfName}`;

    const { error } = await supabase.storage
      .from("posts")
      .upload(storagePdfName, pdf, { upsert: false });

    if (error) throw error;

    const { data } = supabase.storage
      .from("posts")
      .getPublicUrl(storagePdfName);

    pdfUrl = data.publicUrl;
    pdfName = pdf.name;
  }

  // ===================================================
  // Build Payload
  // ===================================================

  const cleanTeacherName = teacherName?.trim() || null;
  const cleanAcademicYear = academicYear?.trim() || null;

  const postPayload = {
    user_id: user.id,
    content: cleanContent,

    images_urls: imageUrls,
    pdf_url: pdfUrl,
    pdf_name: pdfName,

    audience_type: audienceType,
    academic_type: academicType,

    subject_name: resolvedSubjectName,
    teacher_name: cleanTeacherName,
    academic_year: cleanAcademicYear,

    lesson_id: isLinkedLessonPost ? lessonId : null,

    university_id: resolvedUniversityId,
    faculty_id: finalFacultyId,
    specialty_id: finalSpecialtyId,
    level_id: finalLevelId,
    semester_id: finalSemesterId,

    module_id: isSemesterPost ? null : moduleId,
  };

  // ===================================================
  // Insert Post
  // ===================================================

  const { data, error } = await supabase
    .from("posts")
    .insert(postPayload)
    .select("*")
    .single();

  if (error) {
    console.error("CREATE POST ERROR:", error);
    console.error("FAILED POST DATA:", postPayload);

    if (error.code === "42501") {
      throw new Error(
        "ليس لديك صلاحية نشر هذا المنشور في هذا السداسي."
      );
    }

    throw error;
  }

  // ===================================================
  // Create Lesson
  // ===================================================

  if (isLessonPost && subjectId) {
    const { data: lesson, error: lessonError } = await supabase
      .from("lessons")
      .insert({
        subject_id: subjectId,
        title: cleanLessonTitle,
        description: null,
        content: cleanContent,
        created_by: user.id,
      })
      .select(`
        id,
        subject_id,
        title,
        description,
        content,
        created_by,
        created_at,
        updated_at
      `)
      .single();

    if (lessonError) {
      console.error("CREATE LESSON ERROR:", lessonError);
      throw lessonError;
    }

    console.log("LESSON CREATED:", lesson);
  }

  console.log("POST CREATED:", data);

  return data;
}
