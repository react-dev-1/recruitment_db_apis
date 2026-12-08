import { Module } from "@nestjs/common";
import { ReportsService } from "./reports.service";
import { ReportsController } from "./reports.controller";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Job } from "../jobs/entities/job.entity";
import { JobPosting } from "../jobs/entities/job-posting.entity";
import { Application } from "../applications/entities/application.entity";

@Module({
    imports: [TypeOrmModule.forFeature([Application, Job, JobPosting])],
    controllers: [ReportsController],
    providers: [ReportsService],
})

export class ReportsModule {}