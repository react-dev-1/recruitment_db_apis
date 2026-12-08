import { Test } from "@nestjs/testing";
import { AppModule } from "../../../app.module";
import { DataSource } from "typeorm";
import { readFileSync } from "fs";
import { join } from "path";
import { ReportsService } from "../../reports.service";
import { FindJobsDTO } from "../../dto/findReports.dto";

const readSql = (file: string) =>
    readFileSync(join(process.cwd(), 'recruitment_database', file), 'utf8');


describe('ReportsService Int', () => {
    // DataSource - object that holds the database connection, which comes from typeorm
    let dataSource: DataSource;
    let reportsService: ReportsService;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule]
        }).compile()

        dataSource = moduleRef.get(DataSource);
        reportsService = moduleRef.get(ReportsService);

        // drops every table and recreates it empty.
        await dataSource.synchronize(true);

        await dataSource.query(readSql('sample_data.sql'));
        // await dataSource.query(readSql('generated_data.sql'));
    }, 10 * 60 * 1000);

    afterAll(async () => {
        await dataSource.destroy();
    });

    describe('findManyJobs()', () => {
        const titles = (jobs: { title: string }[]) => jobs.map((j) => j.title).sort();

        it('returns all jobs when no filters are given', async () => {
            const jobs = await reportsService.findManyJobs({} as FindJobsDTO);
            expect(jobs).toHaveLength(5);
        });

        it('filters by id', async () => {
            const [backend] = await reportsService.findManyJobs({ title: 'Backend Developer'} as FindJobsDTO);
            const jobs = await reportsService.findManyJobs({ id: backend.id } as FindJobsDTO);

            expect(jobs).toHaveLength(1);
            expect(jobs[0].title).toBe('Backend Developer');
        });

        it('filters by partial, case-insensitive title', async () => {
            const jobs = await reportsService.findManyJobs({ title: 'developer'} as FindJobsDTO);
            expect(titles(jobs)).toEqual(['Backend Developer', 'Frontend Developer']);
        });

        it('filters by employment_type', async () => {
            const jobs = await reportsService.findManyJobs({ employment_type: 'Contract'} as FindJobsDTO);
            expect(titles(jobs)).toEqual(['Data Scientist'])
        });

        it('filters by experience_level', async () => {
            const jobs = await reportsService.findManyJobs({ experience_level: 'Mid'} as FindJobsDTO);
            expect(titles(jobs)).toEqual(['Backend Developer', 'QA Engineer', 'QA Test Engineer']);
        });

        it('filters by status', async () => {
            const jobs = await reportsService.findManyJobs({status: 'closed'} as FindJobsDTO);
            expect(titles(jobs)).toEqual(['Data Scientist']);
        });

        it('it contains multiple filters with AND', async () => {
            const jobs = await reportsService.findManyJobs({
                employment_type: 'Full-time',
                experience_level: 'Mid',
                status: 'open'
            } as FindJobsDTO);
            expect(titles(jobs)).toEqual(['Backend Developer', 'QA Engineer', 'QA Test Engineer']);
        });

        it('return an empty array when nothing matches', async () => {
            const jobs = await reportsService.findManyJobs({ title: 'Doctor'} as FindJobsDTO);
            expect(jobs).toEqual([]);
        });
    });
})