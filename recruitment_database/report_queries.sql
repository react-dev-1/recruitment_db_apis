-- 1. applications per job including zero applications
CREATE INDEX applications_job_applied_idx ON applications (job_id);

EXPLAIN (ANALYZE, BUFFERS, SETTINGS, SUMMARY, FORMAT TEXT)
SELECT j.id, j.title, j.status, COUNT(a.id) AS total_applications
FROM jobs j 
LEFT JOIN applications a ON j.id = a.job_id
GROUP BY j.id, j.title
ORDER BY total_applications DESC;


-- 2. monthly recruitment trends
CREATE INDEX applications_applied_month_idx ON applications ((applied_at::date));

EXPLAIN ANALYZE
SELECT 
	DATE_TRUNC('month', applied_at)::date as month,
	COUNT(id) as total_applications,
	COUNT(CASE WHEN (stage = 'hired') THEN 1 END) AS total_hires,
	COUNT(CASE WHEN (stage = 'rejected') THEN 1 END) AS total_rejects
FROM applications 
GROUP BY DATE_TRUNC('month', applied_at)::date
ORDER BY month;


-- 3. top 10 most applied jobs
EXPLAIN ANALYZE
SELECT j.id, j.title, COUNT(a.id) as total_applications
FROM jobs j 
JOIN applications a ON j.id = a.job_id
GROUP BY j.id, j.title
ORDER BY total_applications DESC
LIMIT 10;
   

-- 4. candidates matching job skills
DROP INDEX IF EXISTS candidate_skills_idx, job_skills_idx;
CREATE INDEX candidate_skills_skill_idx ON candidate_skills (skill_id, candidate_id);
CREATE INDEX job_skills_skill_idx ON job_skills (skill_id, job_id);
 
EXPLAIN ANALYZE
SELECT c.id AS candidate_id,
	   concat(c.first_name, ' ', c.last_name) AS candidate_name, 
	   j.id AS job_id, j.title, 
	   COUNT(*) AS matched_skills, 
	   string_agg(s.name, ', ' ORDER BY s.name) AS matched_skill_names
FROM jobs j       
JOIN job_skills js ON j.id = js.job_id
JOIN skills s     ON s.id = js.skill_id
JOIN candidate_skills cs ON cs.skill_id = js.skill_id
JOIN candidates c ON c.id = cs.candidate_id
WHERE j.status = 'open'
GROUP BY c.id, j.id
ORDER BY j.id, matched_skills DESC, c.id;  


-- 5. conversion rates by stage
CREATE INDEX applications_job_stage_idx ON applications (job_id, stage);

EXPLAIN ANALYZE
SELECT
    j.id,
    j.title,
    COUNT(*) AS total_applications,
    ROUND(COUNT(CASE WHEN a.stage = 'applied' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 2) AS applied_cr,
    ROUND(COUNT(CASE WHEN a.stage = 'screening' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 2) AS screening_cr,
    ROUND(COUNT(CASE WHEN a.stage = 'interview' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 2) AS interview_cr,
    ROUND(COUNT(CASE WHEN a.stage = 'offer' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 2) AS offer_cr,
    ROUND(COUNT(CASE WHEN a.stage = 'hired' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 2) AS hired_cr,
    ROUND(COUNT(CASE WHEN a.stage = 'rejected' THEN 1 END) * 100.0 / NULLIF(COUNT(*),0), 2) AS rejected_cr
FROM jobs j
LEFT JOIN applications a ON a.job_id = j.id
GROUP BY j.id, j.title
ORDER BY total_applications DESC;


-- 6. average time to hire
CREATE INDEX applications_hired_idx
ON applications (job_id, hired_at, applied_at)
WHERE stage = 'hired' AND hired_at IS NOT NULL;

EXPLAIN ANALYZE
WITH first_posting AS (
  SELECT job_id, MIN(published_at) AS first_published_at
  FROM job_postings
  GROUP BY job_id
)
SELECT j.id, j.title,
       COUNT(a.id) AS hires,
       ROUND(AVG(EXTRACT(EPOCH FROM a.hired_at - a.applied_at)) / 86400, 1) AS avg_days_to_hire,
       ROUND(AVG(EXTRACT(EPOCH FROM a.hired_at - fp.first_published_at)) / 86400, 1) AS avg_days_to_fill
FROM applications a
JOIN jobs j ON j.id = a.job_id
LEFT JOIN first_posting fp ON fp.job_id = j.id
WHERE a.stage = 'hired' AND a.hired_at IS NOT NULL
GROUP BY j.id
ORDER BY j.id;


-- 7. candidate ranking by skill match
CREATE INDEX open_job_status_idx ON jobs (id) WHERE status = 'open';

EXPLAIN ANALYZE
SELECT
    j.id   AS job_id,
    j.title,
    c.id   AS candidate_id,
    c.first_name || ' ' || c.last_name AS candidate_name,
    COUNT(*) AS matched_skills,
    SUM(CASE js.importance
            WHEN 'required'  THEN 3
            WHEN 'preferred' THEN 2
            ELSE 1
        END) AS matched_weight,
    RANK() OVER (
        PARTITION BY j.id
        ORDER BY SUM(CASE js.importance
                        WHEN 'required'  THEN 3
                        WHEN 'preferred' THEN 2
                        ELSE 1
                     END) DESC,
                 AVG(COALESCE(cs.years_of_experience, 0)) DESC
    ) AS rank
FROM jobs j
JOIN job_skills js      ON js.job_id = j.id
JOIN candidate_skills cs ON cs.skill_id = js.skill_id
JOIN candidates c       ON c.id = cs.candidate_id
WHERE j.status = 'open'
GROUP BY j.id, j.title, c.id, c.first_name, c.last_name
ORDER BY j.id, rank;


-- 8. jobs without applications
CREATE INDEX applications_job_id_idx ON applications (job_id);

EXPLAIN ANALYZE
SELECT j.id, j.title, j.status, COUNT(a.id) AS total_applications
FROM jobs j 
LEFT JOIN applications a ON a.job_id = j.id
WHERE a.id IS NULL
GROUP BY j.id, j.title
ORDER BY total_applications DESC;

