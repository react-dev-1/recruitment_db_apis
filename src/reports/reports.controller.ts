import { Controller, Get, Query } from "@nestjs/common";
import { ReportsService } from "./reports.service";
import { FindApplicationsDTO, FindJobPostingsDtO, FindJobsDTO, findCandidatesMatchingJobSkillsDTO } from "./dto/findReports.dto";

@Controller('reports')
export class ReportsController {
    constructor(private readonly reportsService: ReportsService) {}

    @Get('summary')
    async getSummaryReport() {
        return await this.reportsService.summaryReport();
    }

    @Get('jobs')
    async findManyJobs(@Query() dto: FindJobsDTO) {
        return await this.reportsService.findManyJobs(dto);
    }

    @Get('job-postings')
    async findManyJobPostings(@Query() dto: FindJobPostingsDtO) {
        return await this.reportsService.findManyJobPostings(dto);
    }

    // 1. applications per job including zero applications
    @Get('applications-per-job')
    async findApplicationsPerJob(@Query() dto: FindJobsDTO) {
        return await this.reportsService.findApplicationsPerJob(dto);
    }

    // 2. monthly recruitment trends
    @Get('monthly-recruitment')
    async findMonthlyRecruitmentTrends(@Query() dto: FindApplicationsDTO) {
        return await this.reportsService.findMonthlyRecruitmentTrends(dto);
    }

    // 3. top 10 most applied jobs
    @Get('most-applied-job')
    async findTop10MostAppliedJobs(@Query() dto: FindJobsDTO) {
        return await this.reportsService.findTop10MostAppliedJobs(dto)
    }

    // 4. candidates matching job skills
    @Get('candidate-job-skills-match')
    async findCandidatesMatchingJobSkills(@Query() dto: findCandidatesMatchingJobSkillsDTO) {
        return await this.reportsService.findCandidatesMatchingJobSkills(dto)
    }

    // 5. conversion rates by stage
    @Get('conversion-rates-by-stage')
    async findConversionRatesByStage(@Query() dto: FindJobPostingsDtO) {
        return this.reportsService.findConversionRatesByStage(dto);
    }

    // 6. average time to hire
    @Get('average-hire-time')
    async findAverageTimeToHire(@Query() dto: FindJobPostingsDtO) {
        return this.reportsService.findAverageTimeToHire(dto);
    }

    // 7. candidate ranking by skill match
    @Get('candidate-ranking-by-skill')
    async findCandidateRankingBySkillMatch(@Query() dto: findCandidatesMatchingJobSkillsDTO) {
        return this.reportsService.findCandidateRankingBySkillMatch(dto);
    }

    // 8. jobs without applications
    @Get('jobs-without-application')
    async findJobsWithoutApplications(@Query() dto: FindApplicationsDTO) {
        return this.reportsService.findJobsWithoutApplications(dto);
    }
}