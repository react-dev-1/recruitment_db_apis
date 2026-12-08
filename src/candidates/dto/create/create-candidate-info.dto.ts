import { Type } from "class-transformer";
import { IsArray, IsDefined, IsOptional, ValidateNested } from "class-validator";
import { CreateCandidateDTO } from "./create-candidate.dto";
import { CreateEducationDTO } from "./create-education.dto";
import { CreateWorkExperienceDTO } from "./create-work-experience.dto";
import { CreateResumeDTO } from "./create-resume.dto";

export class CreateCandidateInfoDto {
  @IsDefined() //requires to be presnet, accepts null and '' but not undefined
  @ValidateNested() // enforces to validate the object
  @Type(() => CreateCandidateDTO) //Converts the plain incoming JSON object into an actual CreateCandidateDTO instance before validation
  candidate!: CreateCandidateDTO;

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true }) //for each element in this array, enforces to validate the object
  @Type(() => CreateEducationDTO)
  educations?: CreateEducationDTO[];

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateWorkExperienceDTO)
  work_experiences?: CreateWorkExperienceDTO[];

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateResumeDTO)
  resumes?: CreateResumeDTO[];
}