import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './infra/prisma/prisma.module.js';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { validateEnv } from './config/env.schema.js';
import { CommonModule } from './common/common.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { MeModule } from './modules/me/me.module.js';
import { RedisModule } from './infra/redis/redis.module.js';
import { SystemSettingsModule } from './infra/settings/system-settings.module.js';
import { MailModule } from './infra/mail/mail.module.js';
import { MediaModule } from './modules/media/media.module.js';
import { StorageModule } from './infra/storage/storage.module.js';
import { SubjectsModule } from './modules/subjects/subjects.module.js';
import { QuestionsModule } from './modules/questions/questions.module.js';
import { ExamsModule } from './modules/exams/exams.module.js';
import { AttemptsModule } from './modules/attempts/attempts.module.js';
import { QuestionImportModule } from './modules/question-import/question-import.module.js';
import { ProgressModule } from './modules/progress/progress.module.js';
import { AiModule } from './infra/ai/ai.module.js';
import { AiChatModule } from './modules/ai-chat/ai-chat.module.js';
import { AiExplanationsModule } from './modules/ai-explanations/ai-explanations.module.js';
import { AiAnalysesModule } from './modules/ai-analyses/ai-analyses.module.js';
import { AiPracticeModule } from './modules/ai-practice/ai-practice.module.js';
import { KnowledgeModule } from './modules/knowledge/knowledge.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { AuditModule } from './infra/audit/audit.module.js';
import { AdminUsersModule } from './modules/admin-users/admin-users.module.js';
import { AdminAuditLogsModule } from './modules/admin-audit-logs/admin-audit-logs.module.js';
import { AdminAiModule } from './modules/admin-ai/admin-ai.module.js';
import { AdminDashboardModule } from './modules/admin-dashboard/admin-dashboard.module.js';
import { AdminReportsModule } from './modules/admin-reports/admin-reports.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { PermissionsModule } from './infra/permissions/permissions.module.js';
import { AdminRolesModule } from './modules/admin-roles/admin-roles.module.js';
import { TeacherDashboardModule } from './modules/teacher-dashboard/teacher-dashboard.module.js';
import { TeacherApplicationsModule } from './modules/teacher-applications/teacher-applications.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    // Tác vụ định kỳ (@Interval): tự nộp bài hết giờ
    ScheduleModule.forRoot(),
    PrismaModule,
    RedisModule,
    SystemSettingsModule,
    MailModule,
    StorageModule,
    AiModule,
    AuditModule,
    PermissionsModule,
    CommonModule,
    AuthModule,
    MeModule,
    MediaModule,
    SubjectsModule,
    QuestionsModule,
    QuestionImportModule,
    ExamsModule,
    AttemptsModule,
    ProgressModule,
    AiExplanationsModule,
    AiAnalysesModule,
    AiPracticeModule,
    KnowledgeModule,
    AiChatModule,
    NotificationsModule,
    AdminUsersModule,
    AdminAuditLogsModule,
    AdminDashboardModule,
    AdminAiModule,
    AdminReportsModule,
    SettingsModule,
    AdminRolesModule,
    TeacherApplicationsModule,
    TeacherDashboardModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
