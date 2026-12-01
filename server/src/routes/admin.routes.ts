
import { Router } from "express";
import type {
  RequestHandler,
  Response,
} from "express";

import type {
  AuthenticatedRequest,
} from "../middleware/auth.middleware.js";

import {
  requireAdmin,
  requireAuth,
} from "../middleware/auth.middleware.js";

import {
  // USERS
  getUsers,
  getUser,
  getStats,
  updateUserRole,
  deleteUser,

  // POSTS
  getAdminPosts,
  deletePost,

  // UNIVERSITIES
  createUniversity,
  getUniversities,
  updateUniversity,
  deleteUniversity,

  // FACULTIES
  createFaculty,
  getFaculties,
  deleteFaculty,

  // DEPARTMENTS
  createDepartment,
  getDepartmentsByFaculty,
  updateDepartment,
  deleteDepartment,

  // SPECIALTIES
  createSpecialty,
  getSpecialties,
  getSpecialtiesByFaculty,
  deleteSpecialty,

  // LEVELS
  createLevel,
  getLevelsBySpecialty,

  // SEMESTERS
  createSemester,
  getSemestersByLevel,

  // MODULES
  createModule,
  getModules,
  getModulesBySemester,

  // SUBJECTS
  createSubject,
  getSubjects,
  getSubjectsByModule,

  // LESSONS
  createLesson,
  getLessonsBySubject,
  updateLesson,
  deleteLesson,
} from "../controllers/admin.controller.js";

import {
  getVolunteerApplications,
  updateVolunteerApplicationStatus,
  issueVolunteerInvitation,
} from "../controllers/admin-volunteer.controller.js";

// =====================================================
// ADAPT ASYNC ADMIN HANDLERS
// =====================================================

function adaptAdminHandler(
  handler: (
    req: AuthenticatedRequest,
    res: Response
  ) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    void handler(
      req as AuthenticatedRequest,
      res
    ).catch(next);
  };
}

const router = Router();

// =====================================================
// ADMIN AUTHENTICATION
// =====================================================

router.use(requireAuth);
router.use(requireAdmin);

// =====================================================
// VOLUNTEER APPLICATIONS & INVITATIONS
// =====================================================

router.get(
  "/volunteer-applications",
  adaptAdminHandler(getVolunteerApplications)
);

router.put(
  "/volunteer-applications/:applicationId/status",
  adaptAdminHandler(updateVolunteerApplicationStatus)
);

router.post(
  "/volunteer-applications/:applicationId/invitation",
  adaptAdminHandler(issueVolunteerInvitation)
);

// =====================================================
// USERS
// =====================================================

router.get("/users", getUsers);
router.get("/users/:userId", getUser);
router.get("/stats", getStats);
router.patch("/users/:userId/role", updateUserRole);
router.delete("/users/:userId", deleteUser);

// =====================================================
// POSTS
// =====================================================

router.get("/posts", getAdminPosts);
router.delete("/posts/:id", deletePost);

// =====================================================
// UNIVERSITIES
// =====================================================

router.post("/universities", createUniversity);
router.get("/universities", getUniversities);
router.put("/universities/:id", updateUniversity);
router.delete("/universities/:id", deleteUniversity);

// =====================================================
// FACULTIES
// =====================================================

router.post("/faculties", createFaculty);
router.get("/faculties", getFaculties);
router.delete("/faculties/:id", deleteFaculty);

// =====================================================
// DEPARTMENTS
// =====================================================

router.get(
  "/departments/faculty/:faculty_id",
  getDepartmentsByFaculty
);

router.post("/departments", createDepartment);
router.put("/departments/:id", updateDepartment);
router.delete("/departments/:id", deleteDepartment);

// =====================================================
// SPECIALTIES
// =====================================================

router.post("/specialties", createSpecialty);
router.get("/specialties", getSpecialties);

router.get(
  "/specialties/faculty/:faculty_id",
  getSpecialtiesByFaculty
);

router.delete("/specialties/:id", deleteSpecialty);

// =====================================================
// LEVELS
// =====================================================

router.post("/levels", createLevel);

router.get(
  "/levels/specialty/:specialty_id",
  getLevelsBySpecialty
);

// =====================================================
// SEMESTERS
// =====================================================

router.post("/semesters", createSemester);

router.get(
  "/semesters/level/:level_id",
  getSemestersByLevel
);

// =====================================================
// MODULES
// =====================================================

router.post("/modules", createModule);
router.get("/modules", getModules);

router.get(
  "/modules/semester/:semester_id",
  getModulesBySemester
);

// =====================================================
// SUBJECTS
// =====================================================

router.post("/subjects", createSubject);
router.get("/subjects", getSubjects);

router.get(
  "/subjects/module/:module_id",
  getSubjectsByModule
);

// =====================================================
// LESSONS
// =====================================================

router.post("/lessons", createLesson);

router.get(
  "/lessons/subject/:subject_id",
  getLessonsBySubject
);

router.put("/lessons/:id", updateLesson);
router.delete("/lessons/:id", deleteLesson);

export default router;
