import { readFileSync } from "fs";
import { join } from "path";
import { DataSource } from "typeorm";
import { ReportsService } from "../../reports.service";
import { Test } from "@nestjs/testing";
import { AppModule } from "../../../app.module";
import { FindJobsDTO } from "../../dto/findReports.dto";

const readSql = (file: string) => 
    readFileSync(join(process.cwd(),'recruitment_database', file), 'utf8');

describe('ReportsService Int - findTop10MostAppliedJobs()', () => {
    let dataSource: DataSource;
    let reportsService: ReportsService;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule]
        }).compile();

        dataSource = moduleRef.get(DataSource);
        reportsService = moduleRef.get(ReportsService);

        await dataSource.synchronize(true);
        await dataSource.query(readSql('sample_data.sql'));

    }, 10 * 60 * 1000)

    afterAll(async () => {
        await dataSource.destroy();
    })

    describe('findTop10MostAppliedJobs()', () => {
        it('returns all top 10 applications without any filters applied', async () => {
            const jobs = await reportsService.findTop10MostAppliedJobs({} as FindJobsDTO);
            expect(jobs).toHaveLength(4);
        })

        it('returns empty array when nothing matches', async () => {
            const jobs = await reportsService.findTop10MostAppliedJobs({title: 'Doctor'} as FindJobsDTO);
            expect(jobs).toEqual([]);
        })
    })
})