import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Candidate } from "./entities/candidate.entity";
import { Education } from "./entities/education.entity";
import { WorkExperience } from "./entities/work-experience.entity";
import { Resume } from "./entities/resume.entity";
import { CandidatesService } from "./candidates.service";
import { CandidatesController } from "./candidates.controller";

@Global()
@Module({
    imports: [TypeOrmModule.forFeature([Candidate, Education, WorkExperience, Resume])], //registers each entity's repository scoped to this module, so you can inject them
    controllers: [CandidatesController],
    providers: [CandidatesService],
    exports: [CandidatesService]
})

export class CandidatesModule {}