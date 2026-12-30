import Fastify from "fastify";
import fastifyJwt from "@fastify/jwt";
import fastifyCors from "@fastify/cors";
import fastifyMultipart from "@fastify/multipart";
import fastifyRateLimit from "@fastify/rate-limit";
import { ZodError } from "zod";
import { MissingTenantError } from "./lib/routeHelpers";
import { env } from "./env";
import { globalRateLimitConfig, loginRateLimitConfig } from "./middlewares/rateLimit";
import { authRoutes } from "./modules/auth/auth.routes";
import { schoolsRoutes } from "./modules/schools/schools.routes";
import { secretariasRoutes } from "./modules/secretarias/secretarias.routes";
import { subjectsRoutes } from "./modules/subjects/subjects.routes";
import { teachersRoutes } from "./modules/teachers/teachers.routes";
import { studentsRoutes } from "./modules/students/students.routes";
import { schoolClassesRoutes } from "./modules/classes/schoolClasses.routes";
import { academicYearsRoutes } from "./modules/academicYears/academicYears.routes";
import { academicPeriodsRoutes } from "./modules/academicPeriods/academicPeriods.routes";
import { eventsRoutes } from "./modules/events/events.routes";
import { academicRoutes } from "./modules/academic/academic.routes";
import { financialRoutes } from "./modules/financial/financial.routes";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes";
import { educationLevelsRoutes } from "./modules/educationLevels/educationLevels.routes";
import { seriesRoutes } from "./modules/series/series.routes";
import { classPeriodsRoutes } from "./modules/classPeriods/classPeriods.routes";
import { timetableRoutes } from "./modules/timetable/timetable.routes";
import { auditRoutes } from "./modules/audit/audit.routes";
import { teacherDashboardRoutes } from "./modules/teacherDashboard/teacherDashboard.routes";
import { demandsRoutes } from "./modules/demands/demands.routes";
import { markOverdueTuitionsJob } from "./modules/financial/financial.jobs";
import { lessonRecordsRoutes } from "./modules/lessonRecords/lessonRecords.routes";
import { studentDisciplineRoutes } from "./modules/studentDiscipline/studentDiscipline.routes";
import { questionsRoutes } from "./modules/questions/questions.routes";
import { examsRoutes } from "./modules/exams/exams.routes";
import { guardiansRoutes } from "./modules/guardians/guardians.routes";
import { facialRoutes } from "./modules/facial/facial.routes";
import { omrRoutes } from "./modules/omr/omr.routes";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

export function buildApp() {
  const app = Fastify({
    logger: env.NODE_ENV !== "test",
    trustProxy: env.NODE_ENV === "production",
  });

  const corsOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  app.register(fastifyCors, {
    origin: env.NODE_ENV === 'production' ? corsOrigins : true,
  });
  app.register(fastifyJwt, { secret: env.JWT_SECRET, sign: { expiresIn: '8h' } });
  app.register(fastifyMultipart, { limits: { fileSize: 10 * 1024 * 1024 } });
  app.register(fastifyRateLimit, globalRateLimitConfig);

  const webDistPath = resolve(__dirname, '../../web/dist')
  const apiOptions = { prefix: env.API_PREFIX || undefined }

  app.register(authRoutes, apiOptions);
  app.register(schoolsRoutes, apiOptions);
  app.register(secretariasRoutes, apiOptions);
  app.register(subjectsRoutes, apiOptions);
  app.register(teachersRoutes, apiOptions);
  app.register(studentsRoutes, apiOptions);
  app.register(guardiansRoutes, apiOptions);
  app.register(schoolClassesRoutes, apiOptions);
  app.register(academicYearsRoutes, apiOptions);
  app.register(academicPeriodsRoutes, apiOptions);
  app.register(eventsRoutes, apiOptions);
  app.register(academicRoutes, apiOptions);
  app.register(financialRoutes, apiOptions);
  app.register(dashboardRoutes, apiOptions);
  app.register(educationLevelsRoutes, apiOptions);
  app.register(seriesRoutes, apiOptions);
  app.register(classPeriodsRoutes, apiOptions);
  app.register(timetableRoutes, apiOptions);
  app.register(auditRoutes, apiOptions);
  app.register(teacherDashboardRoutes, apiOptions);
  app.register(demandsRoutes, apiOptions);
  app.register(lessonRecordsRoutes, apiOptions);
  app.register(studentDisciplineRoutes, apiOptions);
  app.register(questionsRoutes, apiOptions);
  app.register(examsRoutes, apiOptions);
  app.register(facialRoutes, apiOptions);
  app.register(omrRoutes, apiOptions);

  // Overdue tuitions job — runs on boot and every 24 hours
  markOverdueTuitionsJob().catch(() => null)
  setInterval(() => {
    markOverdueTuitionsJob().catch(() => null)
  }, 24 * 60 * 60 * 1000)

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      const firstIssue = error.issues[0]
      const issueMessage = firstIssue?.message
        .replace('Invalid email', 'Informe um e-mail válido.')
        .replace('Required', 'Este campo é obrigatório.')
        .replace('Invalid input', 'Valor inválido.')
      return reply.status(400).send({
        message: issueMessage || "Revise os campos informados e tente novamente.",
        issues: error.issues,
      });
    }
    if (error instanceof MissingTenantError) {
      return reply.status(400).send({ message: error.message });
    }
    if (typeof error === "object" && error !== null && "statusCode" in error) {
      const statusCode = (error as { statusCode?: unknown }).statusCode;
      if (typeof statusCode === "number") {
        return reply.status(statusCode).send(error);
      }
    }
    reply.send(error);
  });

  app.get("/health", async () => ({ status: "ok" }));

  if (existsSync(webDistPath)) {
    app.get('/*', async (request, reply) => {
      if (
        env.API_PREFIX
        && (request.url === env.API_PREFIX || request.url.startsWith(`${env.API_PREFIX}/`))
      ) {
        return reply.status(404).send({ message: 'Not found' })
      }

      const requestedPath = request.url.split('?')[0].replace(/^\/+/, '')
      const requestedFile = resolve(webDistPath, requestedPath || 'index.html')
      const isSafePath = requestedFile === webDistPath
        || requestedFile.startsWith(`${webDistPath}${sep}`)
      const filePath = isSafePath && existsSync(requestedFile)
        ? requestedFile
        : resolve(webDistPath, 'index.html')
      const contentTypes: Record<string, string> = {
        '.css': 'text/css; charset=utf-8',
        '.html': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.png': 'image/png',
        '.svg': 'image/svg+xml',
        '.webmanifest': 'application/manifest+json; charset=utf-8',
        '.woff2': 'font/woff2',
      }

      return reply
        .type(contentTypes[extname(filePath)] || 'application/octet-stream')
        .send(await readFile(filePath))
    })
  }

  return app;
}
