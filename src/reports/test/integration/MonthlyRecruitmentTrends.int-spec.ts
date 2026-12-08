import { Test } from "@nestjs/testing";
import { AppModule } from "../../../app.module";
import { DataSource } from "typeorm";
import { readFileSync } from "fs";
import { join } from "path";
import { ReportsService } from "../../reports.service";
import { FindApplicationsDTO, FindJobsDTO } from "../../dto/findReports.dto";

const readSql = (file: string) =>
    readFileSync(join(process.cwd(), 'recruitment_database', file), 'utf8');

describe('ReportsService Int - findMonthlyRecruitmentTrends()', () => {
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

    describe('findMonthlyRecruitmentTrends()', () => {
        it('returns all monthly recruitment trends when no filters are applied', async () => {
            const {data} = await reportsService.findMonthlyRecruitmentTrends({} as FindApplicationsDTO);
            expect(data).toHaveLength(1);
        })

        it('return an empty array nothing matches', async () => {
            const {data} = await reportsService.findMonthlyRecruitmentTrends({month: '2040-01-01'} as FindApplicationsDTO);
            expect(data).toEqual([]);
        })
    })
})