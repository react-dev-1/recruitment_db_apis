import { Injectable } from "@nestjs/common";
import { JobsService } from "../jobs/jobs.service";
import { FindOptionsWhere, ILike, Repository, SelectQueryBuilder } from "typeorm";
import { Job as JobEntity } from "../jobs/entities/job.entity";
import { InjectRepository } from "@nestjs/typeorm";
import { FindApplicationsDTO, FindJobPostingsDtO, FindJobsDTO, findCandidatesMatchingJobSkillsDTO } from "./dto/findReports.dto";
import { JobPosting as JobPostingEntity} from "../jobs/entities/job-posting.entity";
import { Application as ApplicationEntity } from "../applications/entities/application.entity";
import { CandidateSkill as CandidateSkillEntity} from "../skills/entities/candidate-skill.entity";
import { QueryResult } from "typeorm/browser";

type PaginatedResult<T> = {
    data: T[];
    meta: { total: number, page: number, limit: number, totalPages: number }
};

@Injectable()
export class ReportsService {
    constructor(
        @InjectRepository(ApplicationEntity)
        private readonly applicationsRepository: Repository<ApplicationEntity>,

        @InjectRepository(JobEntity)
        private readonly jobsRepository: Repository<JobEntity>,

        @InjectRepository(JobPostingEntity)
        private readonly jobPostingsRepository: Repository<JobPostingEntity>, 

        private readonly jobsService: JobsService
    ) {}

    /**
     * Runs a paginated query and shapes the response.
     * Assumes the queryBuilder selects a column aliased `total_count`
     * via `COUNT(*) OVER()`.
     */
    private async paginate<T = any>(
        queryBuilder: SelectQueryBuilder<any>,
        page: number,
        limit: number,
    ): Promise<PaginatedResult<T>> {
        const data = await queryBuilder.getRawMany();

        const total = data.length > 0 ? Number(data[0].total_count) : 0;

        // strips the total_count column from every row.
        const cleanedData = data.map(({ total_count, ...rest }) => rest) as T[];

        return {
            data: cleanedData,
            meta: {
                total,
                page,
                limit,
                totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
            },
        };
    }

    async summaryReport() {
        const jobs = await this.jobsService.getAllJobs();

        return {
            totalJobs: jobs.length,
            openPositions: jobs.filter(job => job.status === 'open').length,
            generatedAt: new Date().toISOString()
        }
    }

    async findManyJobs(dto: FindJobsDTO) {
        const { id, title, employment_type, experience_level, status } = dto;

        const conditions: FindOptionsWhere<JobEntity> = {};
        if (id) conditions.id = id;
        if (title) conditions.title = ILike(`%${title}%`);
        if (employment_type) conditions.employment_type = employment_type;       
        if (experience_level) conditions.experience_level = experience_level;    
        if (status) conditions.status = status;

        return this.jobsRepository.find({ where: conditions });
    }

    async findManyJobPostings(dto: FindJobPostingsDtO) {
        const {job_id, platform_name, post_url, published_at, expires_at, job_title, search} = dto;
        const conditions: FindOptionsWhere<JobPostingEntity> | FindOptionsWhere<JobPostingEntity>[] = {
            ...(job_id ? {job_id} : {}),
            ...(platform_name ? {platform_name: ILike(`%${platform_name}%`)} : {}),
            ...(post_url ? {post_url} : {}),
            ...(published_at ? {published_at} : {}),
            ...(expires_at ? {expires_at} : {}),
            ...(search ? {search} : {}),
            ...(job_title ? {job: {title: job_title}} : {}),
        }

        return await this.jobPostingsRepository.find({
            where: conditions,
            relations: {job: true},
            select: {
                id: true,
                platform_name: true,
                post_url: true,
                published_at: true,
                expires_at: true,
                job: {
                    id: true,
                    title: true
                }
            }
        })
    }

    // 1. applications per job including zero applications
    async findApplicationsPerJob(dto: FindJobsDTO) {
        // Destructure pagination variables with defaults
        const { id, title, status, search, page = 1, limit = 20 } = dto;

        // Calculate offset
        const skip = (page - 1) * limit;

        const queryBuilder = this.jobsRepository
            .createQueryBuilder('job')
            .leftJoin('job.application', 'application')
            .select('job.id', 'id')
            .addSelect('job.title', 'title')
            .addSelect('job.status', 'status')
            .addSelect('COUNT(application.id)', 'total_applications')
            .addSelect('COUNT(*) OVER()', 'total_count') 
            .groupBy('job.id')
            .addGroupBy('job.title')
            .orderBy('total_applications', 'DESC')
            .offset(skip)
            .limit(limit);

        title && queryBuilder.andWhere('job.title ILIKE :title', {title: `%${title}%`});
        id && queryBuilder.andWhere('job.id = :id', { id });
        status && queryBuilder.andWhere('job.status = :status', { status });
        if (search) queryBuilder.andWhere('job.title ILIKE :search', { search: `%${search}%` });

        return this.paginate(queryBuilder, page, limit);
    }

    // 2. monthly recruitment trends
    async findMonthlyRecruitmentTrends(dto: FindApplicationsDTO) {
        const { month, page = 1, limit = 20 } = dto;

        const skip = (page - 1) * limit;

        const queryBuilder = this.applicationsRepository
            .createQueryBuilder('application')
            .select("TO_CHAR(applied_at, 'YYYY-MM')", 'month')
            .addSelect('COUNT(id)', 'total_applications')
            .addSelect("COUNT(CASE WHEN (stage = 'hired') THEN 1 END)", 'total_hires')
            .addSelect("COUNT(CASE WHEN (stage = 'rejected') THEN 1 END)", 'total_rejects')
            .addSelect("COUNT(*) OVER()", 'total_count')
            .groupBy("TO_CHAR(applied_at, 'YYYY-MM')")
            .orderBy('month', 'ASC')
            .offset(skip)
            .limit(limit);

        month && queryBuilder.andWhere("TO_CHAR(applied_at, 'YYYY-MM') = :month", {month})

        return this.paginate(queryBuilder, page, limit);
    }

    // 3. top 10 most applied jobs
    async findTop10MostAppliedJobs(dto: FindJobsDTO) {
        const { id, title, search } = dto;

        const queryBuilder = this.jobsRepository
            .createQueryBuilder('job')
            .innerJoin('job.application', 'application')
            .select('job.id', 'id')
            .addSelect('job.title', 'title')
            .addSelect('COUNT(application.id)', 'total_application')
            .groupBy('job.id')
            .addGroupBy('job.title')
            .orderBy('total_application', 'DESC')
            .limit(10);
        
        id && queryBuilder.andWhere('job.id= :id', {id});
        title && queryBuilder.andWhere('job.title ILIKE :title', {title: `%${title}%`});
        if (search) queryBuilder.andWhere('job.title ILIKE :search', { search: `%${search}%` });

        return queryBuilder.getRawMany();
    }

    // 4. candidates matching job skills
    async findCandidatesMatchingJobSkills(dto: findCandidatesMatchingJobSkillsDTO) {
        const { skill_name, job_id, candidate_id, job_title, candidate_name, search, page = 1, limit = 20 } = dto;

        const skip = (page - 1) * limit;

        const queryBuilder = this.jobsRepository
            .createQueryBuilder('job')
            .innerJoin('job.jobSkill', 'job_skill')
            .innerJoin('job_skill.skill', 'skill')
            .innerJoin('skill.candidateSkill', 'candidate_skill')
            .innerJoin('candidate_skill.candidate', 'candidate')
            .select('candidate.id', 'candidate_id')
            .addSelect("concat(candidate.first_name, ' ', candidate.last_name)", 'candidate_name')
            .addSelect('job.id', 'job_id')
            .addSelect('job.title', 'job_title')
            .addSelect('COUNT(*)', 'matched_skills')
            .addSelect("string_agg(skill.name, ', ' ORDER BY skill.name)", 'matched_skill_names')
            .addSelect("COUNT(*) OVER()", 'total_count')
            .where("job.status = 'open'")
            .groupBy('candidate.id')
            .addGroupBy('job.id')
            .orderBy('job.id')
            .addOrderBy('matched_skills', 'DESC')
            .addOrderBy('candidate.id')
            .offset(skip)
            .limit(limit);

        if(job_id) queryBuilder.andWhere('job.id= :job_id', {job_id});
        job_title && queryBuilder.andWhere('job.title ILIKE :job_title', {job_title: `%${job_title}%`});
        candidate_name && queryBuilder.andWhere("concat(candidate.first_name, ' ', candidate.last_name) ILIKE :candidate_name", {candidate_name: `%${candidate_name}%`});
        if (candidate_id) queryBuilder.andWhere('candidate.id= :candidate_id', {candidate_id});
        if (skill_name) queryBuilder.andHaving('bool_or(skill.name ILIKE :skill_name)', { skill_name: `%${skill_name}%` });
        if (search) queryBuilder.andWhere("concat(candidate.first_name, ' ', candidate.last_name) ILIKE :search", {search: `%${search}%`});

        return this.paginate(queryBuilder, page, limit);
    }

    // 5. conversion rates by stage
    async findConversionRatesByStage(dto: FindJobPostingsDtO) {
        const {job_id, job_title, search, page = 1, limit = 20 } = dto;

        const skip = (page - 1) * limit;

        const queryBuilder = this.jobsRepository
        .createQueryBuilder('job')
        .leftJoin('job.application', 'application')
        .select('job.id', 'job_id')
        .addSelect('job.title', 'job_title')
        .addSelect('COUNT(*)', 'total_applications')
        .addSelect("ROUND(COUNT(CASE WHEN application.stage = 'applied' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 1)", 'applied_cr')
        .addSelect("ROUND(COUNT(CASE WHEN application.stage = 'screening' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 1)", 'screening_cr')
        .addSelect("ROUND(COUNT(CASE WHEN application.stage = 'interview' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 1)", 'interview_cr')
        .addSelect("ROUND(COUNT(CASE WHEN application.stage = 'offer' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 1)", 'offer_cr')
        .addSelect("ROUND(COUNT(CASE WHEN application.stage = 'hired' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 1)", 'hired_cr')
        .addSelect("ROUND(COUNT(CASE WHEN application.stage = 'rejected' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 1)", 'rejected_cr')
        .addSelect('COUNT(*) OVER()', 'total_count')
        .groupBy('job.id') 
        .addGroupBy('job.title') 
        .orderBy('total_applications', 'DESC')
        .offset(skip)
        .limit(limit);

        if (job_id) queryBuilder.andWhere('job.id= :job_id', {job_id});
        if (job_title) queryBuilder.andWhere('job.title ILIKE :job_title', {job_title: `%${job_title}%`});
        if (search) queryBuilder.andWhere('job.title ILIKE :search', {search: `%${search}%`});

        return this.paginate(queryBuilder, page, limit);
    }

    // 6. average time to hire
    async findAverageTimeToHire(dto: FindJobPostingsDtO) {
        const {job_id, job_title, search, page = 1, limit = 20} = dto;

        const skip = (page - 1) * limit;

        const firstPostingCte = this.jobPostingsRepository
            .createQueryBuilder('job_posting')
            .select('job_posting.job_id', 'job_id')
            .addSelect('MIN(published_at)', 'first_published_at')
            .groupBy('job_posting.job_id');

        const queryBuilder = this.applicationsRepository
            .createQueryBuilder('application')
            .addCommonTableExpression(firstPostingCte, 'first_posting')
            .select('job.id', 'job_id')
            .addSelect('job.title', 'job_title')
            .addSelect('COUNT(application.id)', 'hires')
            .addSelect("ROUND(AVG(EXTRACT(EPOCH FROM application.hired_at - application.applied_at)) / 86400, 1)", 'avg_days_to_hire')
            .addSelect("ROUND(AVG(EXTRACT(EPOCH FROM application.hired_at - fp.first_published_at)) / 86400, 1)", 'avg_days_to_fill')
            .addSelect("COUNT(*) OVER()", 'total_count')
            .innerJoin('application.job', 'job')
            .leftJoin('first_posting', 'fp', 'fp.job_id = job.id')
            .where('application.stage = :stage', {stage: 'hired'})
            .andWhere("application.hired_at IS NOT NULL")
            .groupBy('job.id')
            .orderBy('job.id')
            .offset(skip)
            .limit(limit)
        
        job_id && queryBuilder.andWhere('job.id= :job_id', {job_id});

        if(job_title) queryBuilder.andWhere('job.title ILIKE :job_title', {job_title: `%${job_title}%`});
        if(search) queryBuilder.andWhere('job.title ILIKE :search', {search: `%${search}%`});
        
        return this.paginate(queryBuilder, page, limit);
    }

    // 7. candidate ranking by skill match
    async findCandidateRankingBySkillMatch(dto: findCandidatesMatchingJobSkillsDTO) {
        const { job_id, candidate_id, job_title, candidate_name, search, page = 1, limit = 20 } = dto;

        const skip = (page - 1) * limit;

        const queryBuilder = this.jobsRepository
            .createQueryBuilder('job')
            .select('job.id', 'job_id')
            .addSelect('job.title', 'job_title')
            .addSelect('candidate.id', 'candidate_id')
            .addSelect("concat(candidate.first_name, ' ', candidate.last_name)", 'candidate_name')
            .addSelect('COUNT(*)', 'matched_skills')
            .addSelect("SUM(CASE job_skill.importance WHEN 'required'  THEN 3 WHEN 'preferred' THEN 2 ELSE 1 END)",  'matched_weight')
            .addSelect("RANK() OVER (PARTITION BY job.id ORDER BY SUM(CASE job_skill.importance WHEN 'required'  THEN 3 WHEN 'preferred' THEN 2 ELSE 1 END) DESC, AVG(COALESCE(candidate_skill.years_of_experience, 0)) DESC)",  'rank')
            .addSelect('COUNT(*) OVER()', 'total_count')
            .innerJoin('job.jobSkill', 'job_skill')
            .innerJoin(CandidateSkillEntity, 'candidate_skill', 'candidate_skill.skill_id = job_skill.skill_id')
            .innerJoin('candidate_skill.candidate', 'candidate')
            .where( 'job.status= :job_status', {job_status: 'open'})
            .groupBy('job.id')
            .addGroupBy('job.title')
            .addGroupBy('candidate.id')
            .addGroupBy('candidate.first_name')
            .addGroupBy('candidate.last_name')
            .orderBy('job.id')
            .addOrderBy('rank')
            .offset(skip)
            .limit(limit);

        job_id && queryBuilder.andWhere('job.id= :job_id', {job_id});
        if(candidate_id) queryBuilder.andWhere('candidate.id= :candidate_id', {candidate_id});
        if(job_title) queryBuilder.andWhere('job.title ILIKE :job_title', {job_title: `%${job_title}%`});
        if(candidate_name) queryBuilder.andWhere("concat(candidate.first_name, ' ', candidate.last_name ) ILIKE :candidate_name", {candidate_name: `%${candidate_name}%`});
        if(search) queryBuilder.andWhere('job.title ILIKE :search', {search: `%${search}%`});

        return this.paginate(queryBuilder, page, limit);
    }

    // 8. jobs without applications
    async findJobsWithoutApplications(dto: FindApplicationsDTO) {
        const {job_title, search, page = 1, limit = 20} = dto;

        const skip = (page - 1) * limit;

        const queryBuilder = this.jobsRepository
            .createQueryBuilder('job')
            .leftJoinAndSelect('job.application', 'application')
            .select('job.id', 'job_id')
            .addSelect('job.title', 'job_title')
            .addSelect('COUNT(application.id)', 'total_applications')
            .addSelect('COUNT(*) OVER()', 'total_count')
            .where('application.id IS NULL')
            .groupBy('job.id')
            .addGroupBy('job.title')
            .orderBy('total_applications', 'DESC')
            .offset(skip)
            .limit(limit);

        if (job_title) queryBuilder.andWhere('job.title ILIKE :job_title', {job_title: `%${job_title}%`});
        if (search) queryBuilder.andWhere('job.title ILIKE :search', {search: `%${search}%`});

        return this.paginate(queryBuilder, page, limit);
    }
}