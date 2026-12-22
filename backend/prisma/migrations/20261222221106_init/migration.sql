-- Enforce the grading scale when a grade is present.
ALTER TABLE `Task`
    ADD CONSTRAINT `Task_grade_range_chk`
    CHECK (`grade` IS NULL OR `grade` BETWEEN 1 AND 5);
