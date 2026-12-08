DO $$
DECLARE
	i INTEGER;
	max_user_id INTEGER := (SELECT MAX(id) FROM users);
	random_user_id INTEGER;
	random_title VARCHAR(100);
	random_description TEXT;
	random_requirements TEXT;
	random_employment_type VARCHAR(100);
	random_experience_level VARCHAR(100);
	random_salary_min DECIMAL(10, 2);
	random_salary_max DECIMAL(10, 2);
	random_status VARCHAR(100); 
BEGIN
	FOR i IN 1..1000 LOOP
		random_user_id := FLOOR(RANDOM() * max_user_id + 1)::INTEGER;
		random_title := (ARRAY['Senior', 'Junior', 'Lead', 'Principal', 'Staff'])[FLOOR(RANDOM() * 4 + 1)::INTEGER] || ' ' || 
						(ARRAY['Software Engineer', 'Data Analyst', 'Product Manager', 'UX Designer', 'DevOps Engineer'])[FLOOR(RANDOM() * 5 + 1)::INTEGER];
		random_description := 'We are looking for a ' || random_title || ' to join our team.';
		-- jobs has UNIQUE (title, requirements); suffix i so the 1000 rows never collide
		random_requirements := 'Requirements: Strong Experience required #' || i;
		random_employment_type := (ARRAY['Full-time', 'Part-time', 'Contract', 'Internship'])[FLOOR(RANDOM() * 4 + 1)::INTEGER];
		random_experience_level := (ARRAY['Entry', 'Mid', 'Senior', 'Lead'])[FLOOR(RANDOM() * 4 + 1)::INTEGER];
		random_salary_min := FLOOR(RANDOM() * 50000 + 10000)::INTEGER;
		random_salary_max := random_salary_min + FLOOR(RANDOM() * 100000 + 1)::INTEGER;
		random_status := (ARRAY['open', 'closed', 'paused'])[FLOOR(RANDOM() * 3 + 1)::INTEGER];
			
		INSERT INTO jobs (hiring_manager_id, title, description, requirements, employment_type, experience_level, salary_min, salary_max, status)
		VALUES (
			random_user_id,
			random_title,
			random_description,
			random_requirements,
			random_employment_type,
			random_experience_level,
			random_salary_min,
			random_salary_max,
			random_status
		);
	END LOOP;
END $$;


DO $$
DECLARE
	i INTEGER;
  	random_first_name VARCHAR(100);
  	random_last_name VARCHAR(100);
  	random_email VARCHAR(255);
  	random_phone VARCHAR(20);
  	random_linkedin_url VARCHAR(255);
  	random_portfolio_url VARCHAR(255);
  	random_address VARCHAR(255);
  	random_city VARCHAR(100);
  	random_country VARCHAR(100);
BEGIN
	FOR i IN 1..10000 LOOP
		random_first_name := (ARRAY['James', 'Mary', 'John', 'Patricia', 'Robert', 'Jennifer', 'Michael', 'Linda', 'William', 'Elizabeth', 'David', 'Barbara', 'Richard', 'Susan', 'Joseph', 'Jessica', 'Thomas', 'Sarah', 'Charles', 'Karen'])[FLOOR(RANDOM() * 20 + 1)];
	  	random_last_name := (ARRAY['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Paul', 'Jackson', 'Martin'])[FLOOR(RANDOM() * 20 + 1)];
	  	random_email := LOWER(random_first_name || '.' || random_last_name || i || '@mail.com');
	  	random_phone := '+94-' || FLOOR(RANDOM() * 999999999 + 100000000)::TEXT;
	  	random_linkedin_url := 'https://linkedin.com/in/' || LOWER(random_first_name || '-' || random_last_name || '-' || FLOOR(RANDOM() * 10000)::TEXT);
	  	random_portfolio_url := 'https:/' || random_first_name || '-portfolio.com';
	  	random_address := FLOOR(RANDOM() * 9999 + 1)::TEXT || ' ' || (ARRAY['Main St', 'Oak Ave', 'Pine Ln', 'Maple Dr', 'Cedar Rd'])[FLOOR(RANDOM() * 5 + 1)::INTEGER];
	  	random_city := (ARRAY['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix'])[FLOOR(RANDOM() * 5 + 1)];
	  	random_country := (ARRAY['USA', 'Canada', 'UK'])[FLOOR(RANDOM() * 3 + 1)];
		INSERT INTO candidates (first_name, last_name, email, phone, linkedin_url, portfolio_url, address, city, country)
		VALUES (
			random_first_name,
		  	random_last_name,
		  	random_email,
		  	random_phone,
		  	random_linkedin_url,
		  	random_portfolio_url,
		  	random_address,
		  	random_city,
		  	random_country
		);
	END LOOP;
END $$;


DO $$
DECLARE
	i INTEGER;
	max_job_id INTEGER := (SELECT MAX(id) FROM jobs);
  	max_skill_id INTEGER := (SELECT MAX(id) FROM skills);
	random_job_id INTEGER;
  	random_skill_id INTEGER;
  	importance VARCHAR(100);
BEGIN
	FOR i IN 1..100 LOOP
		random_job_id := FLOOR(RANDOM() * max_job_id + 1)::INTEGER;
	  	random_skill_id := FLOOR(RANDOM() * max_skill_id + 1)::INTEGER;
	  	importance := (ARRAY['required', 'preferred', 'optional'])[FLOOR(RANDOM() * 3 + 1)::INTEGER];
		INSERT INTO job_skills(job_id, skill_id, importance)
		VALUES (random_job_id, random_skill_id, importance)
		ON CONFLICT (job_id, skill_id) DO NOTHING;
	END LOOP;
END $$;



DO $$
DECLARE
	i INTEGER;
	max_candidate_id INTEGER := (SELECT MAX(id) FROM candidates);
	max_skill_id INTEGER := (SELECT MAX(id) FROM skills);
	random_candidate_id INTEGER;
	random_skill_id INTEGER;
	random_years_of_experience INTEGER;
BEGIN
	FOR i IN 1..100 LOOP
		random_candidate_id := FLOOR(RANDOM() * max_candidate_id + 1);
		random_skill_id := FLOOR(RANDOM() * max_skill_id + 1);
		random_years_of_experience := FLOOR(RANDOM() * 30 + 0);
		INSERT INTO candidate_skills (candidate_id, skill_id, years_of_experience)
		VALUES (random_candidate_id, random_skill_id, random_years_of_experience)
		ON CONFLICT (candidate_id, skill_id) DO NOTHING;
	END LOOP;
END $$;


DO $$
DECLARE
	i INTEGER;
	random_candidate_id INTEGER;
	random_job_id INTEGER;
	random_applied_at TIMESTAMP;
	random_source VARCHAR(100);
	random_stage VARCHAR(100); 
	random_status VARCHAR(50);
	random_rejection_reason TEXT;
BEGIN
	FOR i IN 1..100000 LOOP
		SELECT id INTO random_candidate_id
		FROM candidates
		OFFSET FLOOR(RANDOM() * (SELECT COUNT(*) FROM candidates))::INTEGER
		LIMIT 1;
		
		SELECT id INTO random_job_id
		FROM jobs
		OFFSET FLOOR(RANDOM() * (SELECT COUNT(*) FROM jobs))::INTEGER
		LIMIT 1;
		
		random_applied_at := '2020-01-01'::DATE + (FLOOR(RANDOM() * (365*5))::INTEGER * INTERVAL '1 day');
		random_source := (ARRAY['LinkedIn', 'Glassdoor', 'Top jobs'])[FLOOR(RANDOM() * 3 + 1)::INTEGER];
		random_stage := (ARRAY['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'])[FLOOR(RANDOM() * 6 + 1)::INTEGER];
		random_status := (ARRAY['in_progress', 'rejected', 'withdrawn', 'accepted'])[FLOOR(RANDOM() * 4 + 1)::INTEGER];
		random_rejection_reason := CASE WHEN RANDOM() < 0.8 THEN 'Not a good fit' ELSE NULL END;
		INSERT INTO applications (candidate_id, job_id, applied_at, source, stage, status, rejection_reason)
		VALUES (
			random_candidate_id,
			random_job_id,
			random_applied_at,
			random_source,
			random_stage,
			random_status,
			random_rejection_reason
		)
		ON CONFLICT (candidate_id, job_id) DO NOTHING;
	END LOOP;
END $$;

