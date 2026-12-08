import { readFileSync } from "fs"
import { join } from "path"
import { DataSource, Repository } from "typeorm";
import { ReportsService } from "../../reports.service";
import { Test } from "@nestjs/testing";
import { AppModule } from "../../../app.module";
import { findCandidatesMatchingJobSkillsDTO, FindJobPostingsDtO } from "../../dto/findReports.dto";

const readSql = (file: string) => 
    readFileSync(join(process.cwd(), 'recruitment_database', file), 'utf8');

describe('ReportsService Int - findCandidateRankingBySkillMatch()', () => {
    let dataSource: DataSource;
    let reportsService: ReportsService;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule]
        }).compile();

        dataSource = moduleRef.get(DataSource);
        reportsService = moduleRef.get(ReportsService);

        await dataSource.synchronize(true);
        await dataSource.query(readSql('sample_data.sql'))
    });

    afterAll(async () => {
        await dataSource.destroy();
    })

    describe('findCandidateRankingBySkillMatch()', () => {
        it('returns all records when no filters are applied', async () => {
            const {data, meta} = await reportsService.findCandidateRankingBySkillMatch({} as findCandidatesMatchingJobSkillsDTO)
            expect(data).toHaveLength(3);
            expect(meta.total).toBe(3);
        });

        it('return empty array when nothing matches', async () => {
            const {data} = await reportsService.findCandidateRankingBySkillMatch({job_title: 'Doctor'} as findCandidatesMatchingJobSkillsDTO);
            expect(data).toEqual([])
        });
    })
})