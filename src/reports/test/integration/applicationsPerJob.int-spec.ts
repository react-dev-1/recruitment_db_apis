import { Test } from "@nestjs/testing";
import { AppModule } from "../../../app.module";
import { DataSource } from "typeorm";
import { readFileSync } from "fs";
import { join } from "path";
import { ReportsService } from "../../reports.service";
import { FindJobsDTO } from "../../dto/findReports.dto";
import { BadRequestException, ValidationPipe } from "@nestjs/common";

const readSql = (file: string) =>
    readFileSync(join(process.cwd(), 'recruitment_database', file), 'utf8');

describe('ReportsService Int - findApplicationsPerJob()', () => {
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

    describe('findApplicationsPerJob()', () => {
        it('returns all applications per jobs when no filters are given', async () => {
            const {data} = await reportsService.findApplicationsPerJob({} as FindJobsDTO);
            expect(data).toHaveLength(5);
        });

        it('returns one row per job when no filters are given', async () => {
            const { data, meta } = await reportsService.findApplicationsPerJob({} as FindJobsDTO);
            expect(data).toHaveLength(5);
            expect(meta.total).toBe(5);
        });

        it('filters by job_id', async () => {
            const {data: [backend]} = await reportsService.findApplicationsPerJob({ title: 'Backend Developer'} as FindJobsDTO);
            const {data: jobs} = await reportsService.findApplicationsPerJob({ id: backend.id } as FindJobsDTO);

            expect(jobs).toHaveLength(1);
            expect(jobs[0].title).toBe('Backend Developer');
        });

        it('return all applications per job', async () => {
            const {data} = await reportsService.findApplicationsPerJob({title: "Backend Developer"} as FindJobsDTO);

            expect(data).toHaveLength(1);
        });

        it('filters by partial, case-insensitive title', async () => {
            const {data} = await reportsService.findApplicationsPerJob({ title: 'developer'} as FindJobsDTO);
            expect(data.map(d => d.title).sort()).toEqual(['Backend Developer', 'Frontend Developer']);
        });

        it('filters by status', async () => {
            const {data} = await reportsService.findApplicationsPerJob({status: 'closed'} as FindJobsDTO);
            expect(data.map(d => d.title)).toEqual(['Data Scientist']);
        });

        // empty dataset
        it('return an empty array when nothing matches', async () => {
            const {data} = await reportsService.findApplicationsPerJob({ title: 'Doctor'} as FindJobsDTO);

            expect(data).toEqual([]);
        });

        // accuracy
        it('counts applications per job including jobs with zero applications', async () => {
            const { data } = await reportsService.findApplicationsPerJob({} as FindJobsDTO);
            const byTitle = Object.fromEntries(data.map(d => [d.title, Number(d.total_applications)]));

            expect(byTitle).toEqual({
                'Backend Developer': 2,
                'Frontend Developer': 1,
                'Data Scientist': 2,
                'QA Engineer': 1,
                'QA Test Engineer': 0
            });
        });

        // invalid inputs 
        it('rejects query with invalid values', async () => {
            const validationPipe = new ValidationPipe({
                transform: true,
                whitelist: true,
                forbidNonWhitelisted: true
            });
            const metadata = {
                type: 'query' as const,
                metatype: FindJobsDTO,
                data: ''
            };

            await expect(validationPipe.transform({ id: 'not-an-integer' }, metadata)).rejects.toThrow(BadRequestException);

            await expect(validationPipe.transform({ page: '0' }, metadata)).rejects.toThrow(BadRequestException);
        });

        // zero-application jobs
        it('returns every job with zero application when there are no applications', async () => {
            await dataSource.query('DELETE FROM applications');
            const {data, meta} = await reportsService.findApplicationsPerJob({} as FindJobsDTO);

            expect(data).toHaveLength(5);
            expect(data.map(d => d.total_applications)).toEqual(["0", "0", "0", "0", "0"]);
            expect(meta.total).toBe(5);
        })
    })
})