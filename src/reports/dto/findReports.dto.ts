import { IsInt, IsObject, IsOptional, IsString, Matches, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { CreateJobDTO } from '../../jobs/dto/create-job.dto';
import { CreateJobPostingDTO } from '../../jobs/dto/create-job-posting.dto';
import { CreateApplicationDTO } from '../../applications/dto/create-application.dto';
import { PaginationDTO } from './pagination.dto';

const MONTH_FORMAT_REGEX = /^\d{4}-\d{2}$/;

class FindByIdDTO {
  @IsInt()
  @IsOptional()
  @Type(() => Number)
  id?: number;
}

class FindBySearchDTO{
  @IsString()
  @IsOptional()
  search?: string;
}

export class FindJobsDTO extends IntersectionType(
  PartialType(CreateJobDTO),
  PaginationDTO,
  FindByIdDTO,
  FindBySearchDTO
) {}


export class FindJobPostingsDtO extends IntersectionType(
  PartialType(CreateJobPostingDTO),
  PaginationDTO,
  FindBySearchDTO
) {
  @IsInt()
  @IsOptional()
  @Type(() => Number)
  job_id?: number;

  @IsString()
  @IsOptional()
  job_title?: string;
}

export class FindApplicationsDTO extends IntersectionType(
  PartialType(CreateApplicationDTO),
  PaginationDTO,
  FindByIdDTO,
  FindBySearchDTO
) {
  @IsOptional()
  // Optional: Validate that the user sends exactly YYYY-MM format
  @Matches(/^\d{4}-\d{2}$/, { message: 'month must be in YYYY-MM format' })
  month?: string;

  @IsString()
  @IsOptional()
  job_title?: string;
}

export class findCandidatesMatchingJobSkillsDTO extends IntersectionType(
  PartialType(PaginationDTO),
  FindBySearchDTO
 ) {
  @IsInt()
  @IsOptional()
  @Type(() => Number)
  job_id?: number;

  @IsInt()
  @IsOptional()
  @Type(() => Number)
  candidate_id?: number;

  @IsString()
  @IsOptional()
  job_title?: string;

  @IsString()
  @IsOptional()
  candidate_name?: string;

  @IsString()
  @IsOptional()
  skill_name?: string;
}
