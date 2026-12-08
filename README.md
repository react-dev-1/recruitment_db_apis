# Recruitment Applications REST API

A NestJS and TypeScript API backed by PostgreSQL and TypeORM. It uses the recruitment schema and fictional seed data in [`recruitment_database`](./recruitment_database/README.md).

## Local setup

Requirements: Node.js, npm, and PostgreSQL.

1. Create a database and run the schema and sample data scripts from the repository root:

   ```powershell
   psql -d postgres -c "CREATE DATABASE recruitment_db;"
   psql -d recruitment_db -f .\recruitment_database\schema.sql
   psql -d recruitment_db -f .\recruitment_database\sample_data.sql
   ```

   These scripts are for a fresh database. The sample dataset includes four candidates and five jobs; on a fresh setup, Jane Smith is candidate `3` and Backend Developer is job `1`.

2. To add bulk synthetic data, run the generator after the sample data:

   ```powershell
   psql -d recruitment_db -f .\recruitment_database\generated_data.sql
   ```

   The current script attempts 1,000 jobs, 10,000 candidates, and 100,000 application inserts. Application pairs are unique, and duplicate attempts are skipped, so 100,000 attempts do **not** guarantee 100,000 inserted synthetic applications. The script uses PostgreSQL `RANDOM()` and is not deterministic or safe to rerun against the same seeded database. Verify the resulting row count before treating the 100,000-application target as met:

   ```powershell
   psql -d recruitment_db -c "SELECT COUNT(*) AS total_applications FROM applications;"
   ```

   To count only rows added by bulk generation, record the application count before running the script and subtract it from the count afterward. If the required synthetic count is not reached, the generator must make additional attempts and the added-row count must be checked again.

3. Create a `.env` file in the repository root with connection details for the development database:

   ```dotenv
   DB_HOST=localhost
   DB_PORT=5432
   DB_USERNAME=postgres
   DB_PASSWORD=your_local_postgres_password
   DB_NAME=recruitment_db
   PORT=3000
   ```

4. Install dependencies and start the API:

   ```powershell
   npm install
   npm run start:dev
   ```

   The server listens on `http://localhost:3000` unless `PORT` is set differently. TypeORM's `synchronize` option is enabled in the current app configuration; this is suitable only for local development, not production.

## Application API

### Submit an application

`POST /applications/:candidateId/:jobId`

`candidateId` and `jobId` are integer IDs. The request body requires `status`; other fields are optional.

```powershell
curl.exe -i -X POST http://localhost:3000/applications/3/1 `
  -H "Content-Type: application/json" `
  -d '{"status":"in_progress","source":"Company Website","stage":"applied"}'
```

On success, NestJS returns `201 Created` with the saved application, for example:

```json
{
  "id": 5,
  "applied_at": "2026-11-25T03:11:00.000Z",
  "source": "Company Website",
  "stage": "applied",
  "status": "in_progress",
  "rejection_reason": null
}
```

Submitting the same candidate/job pair again returns `409 Conflict` for a sequential repeat and does not create another row. The database has a `UNIQUE (candidate_id, job_id)` constraint as the final integrity guarantee. Valid integer IDs for a candidate or job that does not exist return `404 Not Found`. Invalid IDs, invalid JSON fields, or an invalid/missing `status` return `400 Bad Request`. Accepted `status` values are `in_progress`, `rejected`, `withdrawn`, and `accepted`; accepted `stage` values are `applied`, `screening`, `interview`, `offer`, `hired`, and `rejected`. `applied_at`, when provided, must be a date.

NestJS errors use its standard JSON response format, including `statusCode`, `message`, and `error`.

### Retrieve applications

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/applications` | Return all applications |
| `GET` | `/applications/:id` | Return one application |
| `GET` | `/applications/all` | Return applications with candidate and job data |
| `GET` | `/applications/:id/candidate/:candidateId` | Return one application for a candidate |
| `GET` | `/applications/:id/job/:jobId` | Return one application for a job |
| `GET` | `/applications/candidate/:candidateId` | Return all applications for a candidate |
| `GET` | `/applications/job/:jobId` | Return all applications for a job |
| `POST` | `/applications/:candidateId/:jobId` | Create an application for an existing candidate and job |
| `POST` | `/applications/:userId/info` | Create application along with candidate and job |
| `PATCH` | `/applications/info/:candidateId/:jobId` | Update an application |
| `DELETE` | `/applications/info/:candidateId/:jobId` | Delete an application |

## Reporting API

The report routes are registered under `/reports`. Except for the fixed top-10 endpoint, paginated report results use this response shape:

```json
{
  "data": [],
  "meta": {
    "total": 0,
    "page": 1,
    "limit": 20,
    "totalPages": 0
  }
}
```

`page` defaults to `1`; `limit` defaults to `20` and is limited to `100` by the pagination DTO. The global NestJS `ValidationPipe` transforms and validates query values and rejects unknown query parameters.

| Method | Path | Purpose and main query filters |
| --- | --- | --- |
| `GET` | `/reports/applications-per-job` | Application count per job, including jobs with zero applications. Filters: `id`, `title`, `status`, `search`, `page`, `limit`. |
| `GET` | `/reports/monthly-recruitment` | Applications, hires, and rejections grouped by application month. Filters: `month` (`YYYY-MM`), `page`, `limit`. |
| `GET` | `/reports/most-applied-job` | Top 10 jobs by application count. Filters: `id`, `title`, `search`; result is capped at 10. |
| `GET` | `/reports/candidate-job-skills-match` | Candidates sharing skills with open jobs. Filters include `job_id`, `candidate_id`, `job_title`, `candidate_name`, `skill_name`, `search`, `page`, `limit`. |
| `GET` | `/reports/conversion-rates-by-stage` | Per-job distribution of applications across stages. Filters: `job_id`, `job_title`, `search`, `page`, `limit`. |
| `GET` | `/reports/average-hire-time` | Average days from application to hire and from first posting to hire. Filters: `job_id`, `job_title`, `search`, `page`, `limit`. |
| `GET` | `/reports/candidate-ranking-by-skill` | Ranks candidates for open jobs by weighted matching skills and experience. Filters include `job_id`, `candidate_id`, `job_title`, `candidate_name`, `search`, `page`, `limit`. |
| `GET` | `/reports/jobs-without-application` | Jobs with no applications. Filters: `job_title`, `search`, `page`, `limit`. |

Example:

```powershell
curl.exe "http://localhost:3000/reports/applications-per-job?page=1&limit=20"
curl.exe "http://localhost:3000/reports/monthly-recruitment?month=2026-11"
curl.exe "http://localhost:3000/reports/candidate-ranking-by-skill?job_id=1"
```

### Query approach and metric definitions

The HTTP reporting methods currently use TypeORM QueryBuilder in `src/reports/reports.service.ts`. `recruitment_database/report_queries.sql` contains standalone SQL examples and `EXPLAIN` statements; the HTTP handlers do not execute that SQL file. The report controller delegates to the service, and query filters are represented by DTOs.

1. **Applications per job:** left-joins applications and counts `application.id`, preserving jobs with no applications.
2. **Monthly recruitment trends:** groups by `TO_CHAR(applied_at, 'YYYY-MM')`; hire and rejection counts use the current application stage, grouped by the application month.
3. **Top applied jobs:** inner-joins applications, groups by job, sorts by count, and returns at most ten.
4. **Candidates matching job skills:** joins job skills to candidate skills and groups matches by candidate and job.
5. **Stage rates:** counts applications in each current stage as a percentage of the job's applications. This is a stage distribution, not a transition/cohort conversion rate.
6. **Average time to hire:** averages `hired_at - applied_at`; time to fill uses the earliest job posting's `published_at` as the starting date.
7. **Candidate ranking:** scores required skills as 3, preferred as 2, and optional as 1, then ranks using weighted score and average years of experience.
8. **Jobs without applications:** left-joins applications and selects jobs whose application row is null.

### Schema requirements and metric limitations

- `applications.applied_at` is needed for monthly cohorts and time-to-hire calculations.
- `applications.hired_at` is present in the schema and is needed for time-to-hire. It must be populated consistently for hired applications; the synthetic generator currently does not generate it.
- `job_postings.published_at` is used as the job-fill start date. The current metric uses the earliest posting per job; confirm that this matches the business definition of “time to fill.”
- `applications` stores only the current stage. Accurate stage-entry counts, stage durations, and true stage-to-stage conversion rates require a stage-history table with application ID, stage, and entered/exited timestamps (or equivalent event data).
- The conversion-rate QueryBuilder currently uses `COUNT(*)` after a left join. For a job with no applications, that counts the joined placeholder row as one. Use `COUNT(application.id)` for the denominator and total before treating zero-application conversion percentages as accurate.
- The standalone monthly SQL in `report_queries.sql` currently groups by `applied_at::date` (day), while the API groups by month. Align the SQL grouping with the API's month expression before using it as the monthly report reference or benchmark.

## Indexing and performance

`recruitment_database/report_queries.sql` defines report indexes and includes `EXPLAIN ANALYZE` queries. The intended access paths and ordering are:

| Index | Intended use and ordering |
| --- | --- |
| `applications(job_id)` | Supports application-to-job joins and job-filtered aggregation; `job_id` is the join key. |
| `applications((applied_at::date))` | Expression index for the daily expression currently used in the standalone SQL. It does not match the API's `TO_CHAR(..., 'YYYY-MM')` grouping expression. |
| `candidate_skills(skill_id, candidate_id)` | Starts with the shared skill lookup, then covers the candidate ID used in the join. |
| `job_skills(skill_id, job_id)` | Starts with skill matching, then covers the related job ID. |
| `applications(job_id, stage)` | Leads with the job join/filter, then the stage used for stage counts. |
| Partial `applications(job_id, hired_at, applied_at)` where hired and `hired_at IS NOT NULL` | Restricts the index to hire-time rows and supports job lookup and date calculations. |
| Partial `jobs(id)` where `status = 'open'` | Restricts entries to open jobs used in skill matching/ranking. |

The SQL file also defines both `applications_job_applied_idx` and `applications_job_id_idx` on `applications(job_id)`. These appear redundant; verify index usage and remove unnecessary duplicates before keeping both. Indexes add storage and increase insert, update, and delete work, so retain them only when measurements show a useful read benefit.

#### Capturing comparable plans

The candidate-ranking, average-time-to-hire, and conversion-rate queries have before/after measurements recorded below. Each is a single run, not a repeated median, and the database version, hardware, and cache conditions were not recorded. Do not interpret them as controlled benchmarks. Other reports still need measurements. To capture comparable results:

1. Load and verify the same large dataset, then clone it into disposable before/after databases. Do not benchmark against a production database.
2. Run `ANALYZE;` in both databases. In the before database, run only the report `SELECT` statements with `EXPLAIN (ANALYZE, BUFFERS, SETTINGS, SUMMARY, FORMAT TEXT)`; omit report-index DDL.
3. In the after database, create the report indexes, run `ANALYZE;`, and run the exact same `SELECT` statements with the same `EXPLAIN` options.
4. Repeat each measurement after a warm-up and compare median execution time, plan nodes, and buffer reads/hits. The planner may choose not to use an index, especially when a query scans and aggregates most of a table.
5. Save the raw plans and record environment details with the results.

| Report | Rows returned by plan | Before estimated cost / execution | After estimated cost / execution | Index tested |
| --- | ---: | --- | --- | --- |
| Conversion rates | 1,006 jobs (99,512 joined rows) | `6203.72..6206.23` / 113.981 ms | `5872.57..5875.08` / 134.284 ms | Composite `applications(job_id, stage)` |
| Average time to hire | 1 job (2 qualifying hires) | `2544.51..2544.56` / 11.088 ms | `42.03..42.08` / 0.414 ms | Partial `applications(job_id, hired_at, applied_at)` where hired and `hired_at IS NOT NULL` |
| Candidate ranking | 2,075,334 | `1699.45..861171.12` / 22,341.917 ms | `1646.66..861143.81` / 18,454.879 ms | Partial `jobs(id)` where `status = 'open'` |

The estimated costs are PostgreSQL planner cost units (`startup cost..total cost`), not milliseconds or measured resource use. Execution times are actual elapsed milliseconds from the supplied plans.

#### Plan operator summaries

These are summaries of the supplied plans, not replacements for the raw `EXPLAIN ANALYZE` output:

| Report | Before index | After index | Interpretation |
| --- | --- | --- | --- |
| Conversion rates | `Seq Scan` on applications + `Seq Scan` on jobs → `Hash Right Join` → `HashAggregate` → `Sort` | `Index Only Scan` on applications + `Seq Scan` on jobs → `Hash Right Join` → `HashAggregate` → `Sort` | The composite index was scanned for all applications. The query has no selective predicate, and this one run was slower after index creation. |
| Average time to hire | `Seq Scan` on applications → nested-loop job lookup → left join to aggregated postings → `Sort` → `GroupAggregate` | Partial index scan of qualifying applications → job lookup → hash join to aggregated postings → `Sort` → `GroupAggregate` | The partial index narrowed application input from 99,511 rows to two qualifying hires and changed the join strategy. |
| Candidate ranking | `Seq Scan` on jobs → merge join to job skills → nested loops with memoized candidate-skill/candidate lookups → incremental sorts → `GroupAggregate` → `WindowAgg` → incremental sort | Partial index scan of open jobs → merge join to job skills → nested loops with memoized candidate-skill/candidate lookups → incremental sorts → `GroupAggregate` → `WindowAgg` → incremental sort | The partial index supplies only open jobs in ID order, avoiding the jobs sort. Most remaining work is the multi-million-row join, aggregation, sorting, and ranking. |

For conversion rates, the observed single-run execution time **increased by 20.303 ms (about 17.8%)** after adding `applications_job_stage_idx`. The estimated total planner cost decreased from `6206.23` to `5875.08`, but the actual plan changed from a sequential scan of applications to an index-only scan that still read all 99,511 application rows. The index-only scan took 23.715 ms and read 105 buffers; it had zero heap fetches. The before sequential scan took 10.839 ms and used 1,265 shared-buffer hits. Since this report aggregates all applications without a selective filter, scanning the whole index was slower in this run than scanning the table. The lower estimated cost did not translate into lower elapsed time; repeat measurements under consistent cache conditions before deciding whether to retain this index for this report.

For average time to hire, the observed single-run execution time fell by **10.674 ms (about 96.3%)** after creating `applications_hired_idx`. The before plan scanned 99,511 application rows and filtered out 99,509; the after plan used the partial index to retrieve the two qualifying hires. The join plan also changed from a nested-loop left join to a hash right join. Shared buffer activity dropped from 1,273 hits to 9 hits and one read, while planning time increased from 2.667 ms to 4.797 ms. As with the candidate-ranking result, repeat warm runs and compare medians before attributing the full timing difference to the index.

For average time to hire, the top-level estimated total cost fell from `2544.56` to `42.08`. The applications access path changed from a sequential scan with estimated cost `0.00..2508.89` to an index scan with estimated cost `0.13..8.14`.

For candidate ranking, the observed single-run execution time fell by **3,887.038 ms (about 17.4%)** after the partial index was created. The plan changed from a sequential scan of `jobs` (1,004 rows scanned, 642 filtered out; estimated cost `0.00..37.58`) to an index scan using `open_job_status_idx` (364 open jobs; estimated cost `0.15..26.60`). The top-level estimated total cost changed only slightly, from `861171.12` to `861143.81`, because the plan remains dominated by processing and ranking the large joined result. The output row count was the same in both runs.

The index did not remove the dominant work: the plan still processed 2,825,882 joined rows, then performed aggregation, incremental sorts, and window ranking to return 2,075,334 rows. Shared buffer hits were similar (32,301 before and 32,303 after); the after plan also reported one buffer read. Planning time increased from 2.793 ms to 5.098 ms. These are single-run observations, so cache and run-to-run variation may contribute to the execution-time difference. Repeat warm runs on the target dataset and compare medians before attributing the improvement to the index.

## Integration tests

Integration tests are in `src/reports/test/integration`. They connect through `AppModule`, synchronize the schema, and load `sample_data.sql`. Configure `.env.test` to use a disposable test database: the test setup calls `synchronize(true)`, which drops and recreates tables. Never point it at a database containing data you need.

The `test:int` package script starts Jest in watch mode. For a one-shot run from PowerShell, use:

```powershell
npx jest --runInBand --no-cache --config .\jest-int.json --watch=false
```

Current test coverage includes report result checks and filters, but the suites mostly call `ReportsService` directly rather than exercising HTTP requests. DTO validation tests invoke `ValidationPipe` directly. Before claiming the integration tests pass, run the command against the configured test database and record the result. The applications-per-job test currently expects four zero counts after deleting all applications while also expecting five jobs; update that assertion to check that all five returned counts are zero.

## Challenges, status, and remaining verification

- **Duplicate synthetic applications:** the `(candidate_id, job_id)` uniqueness constraint protects relational integrity, and `ON CONFLICT DO NOTHING` skips duplicate pairs. Because the generator makes a fixed number of attempts, it must be run with enough attempts and the inserted-row delta verified to meet the 100,000 synthetic-row target.
- **Metric accuracy:** current-stage data cannot reconstruct stage transitions. Populate `hired_at` and add stage history if the requested metrics are intended to represent actual funnel conversions or stage durations.
- **Performance evidence:** execution plans, bottleneck analysis, and before/after measurements remain to be captured; no timings are claimed in this README.

## Useful commands

```powershell
npm run build
npm test
npm run test:e2e
```
