CREATE DATABASE IF NOT EXISTS `pak_lawfirm_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `pak_lawfirm_db`;

CREATE TABLE `expertises` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `title` VARCHAR(100) NOT NULL UNIQUE,
    `description` TEXT,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(50) NOT NULL UNIQUE,
    `password` VARCHAR(255) NOT NULL,
    `full_name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(100) NOT NULL UNIQUE,
    `phone` VARCHAR(15),
    `role` ENUM('Senior Partner', 'Associate', 'Munshi') NOT NULL,
    `expertise_id` INT DEFAULT NULL,
    `status` ENUM('Active', 'Inactive') DEFAULT 'Active',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`expertise_id`) REFERENCES `expertises`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `clients` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `first_name` VARCHAR(50) NOT NULL,
    `last_name` VARCHAR(50) NOT NULL,
    `cnic` VARCHAR(15) NOT NULL UNIQUE,
    `phone` VARCHAR(15) NOT NULL,
    `email` VARCHAR(100),
    `address` TEXT NOT NULL,
    `profession` VARCHAR(100),
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_cnic` (`cnic`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `cases` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `client_id` INT NOT NULL,
    `case_number` VARCHAR(50) NOT NULL,
    `case_year` INT NOT NULL,
    `case_title` VARCHAR(255) NOT NULL,
    `court_tier` ENUM(
        'Supreme Court of Pakistan',
        'Lahore High Court',
        'Sindh High Court',
        'Peshawar High Court',
        'Balochistan High Court',
        'Islamabad High Court',
        'District & Sessions Court',
        'Civil Court',
        'Banking Court',
        'NAB Tribunal',
        'Anti-Terrorism Court',
        'Family Court'
    ) NOT NULL,
    `case_category` ENUM('Civil', 'Criminal', 'Corporate', 'Tax', 'Constitutional', 'Family') NOT NULL,
    `bench_type` ENUM('Single Bench', 'Division Bench', 'Full Bench') DEFAULT 'Single Bench',
    `opposing_party` VARCHAR(255) NOT NULL,
    `opposing_counsel` VARCHAR(255),
    `stage` VARCHAR(100) DEFAULT 'Writ Petition / Initial Filing',
    `status` ENUM('Active', 'Decided', 'Suspended', 'Archived') DEFAULT 'Active',
    `assigned_lawyer_id` INT,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE RESTRICT,
    FOREIGN KEY (`assigned_lawyer_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
    UNIQUE KEY `unique_case_index` (`case_number`, `case_year`, `court_tier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `case_diary` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `case_id` INT NOT NULL,
    `hearing_date` DATE NOT NULL,
    `hearing_time` TIME DEFAULT '09:00:00',
    `judge_name` VARCHAR(150) NOT NULL,
    `court_room` VARCHAR(50),
    `fixed_for` ENUM(
        'Initial Hearing',
        'Written Statement',
        'Frame of Issues',
        'Evidence',
        'Arguments',
        'Interim Order',
        'Final Judgment'
    ) NOT NULL,
    `interim_order` TEXT,
    `attendance_status` ENUM('Attended', 'Adjourned', 'Left Over') DEFAULT 'Attended',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`case_id`) REFERENCES `cases`(`id`) ON DELETE CASCADE,
    INDEX `idx_hearing_date` (`hearing_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `finances` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `case_id` INT NOT NULL,
    `transaction_type` ENUM('Retainer Fee', 'Per-Appearance Fee', 'Success Fee', 'Expense') NOT NULL,
    `amount` DECIMAL(15, 2) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `payment_status` ENUM('Paid', 'Unpaid', 'Partially Paid') DEFAULT 'Paid',
    `transaction_date` DATE NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`case_id`) REFERENCES `cases`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `expertises` (`id`, `title`, `description`) VALUES
(1, 'Criminal Defense', 'Specialized handling of corporate crimes, sessions trials, and bail applications.'),
(2, 'Civil & Property Law', 'Focus on land acquisition disputes, inheritance, and stay orders.'),
(3, 'Corporate & Taxation', 'Tax filing appeals, constitutional writ challenges, and corporate drafting.'),
(4, 'Family Law', 'Khula, custody, guardianship, maintenance, and family court proceedings.');

INSERT IGNORE INTO `users` (`username`, `password`, `full_name`, `email`, `phone`, `role`, `expertise_id`) VALUES
('senior_partner', 'senior123', 'Chaudhary Usman Aslam', 'senior.partner@gmail.com', '0300-1112233', 'Senior Partner', 1),
('associate_1', 'saleh123', 'Syed Saleh Bukhari', 'saleh.bukhari@gmail.com', '0321-2223344', 'Associate', 2),
('munshi_clerk', 'munshi123', 'Muhammad Hussain', 'hussain.clerk@gmail.com', '0333-3334455', 'Munshi', NULL),
('associate_tax', 'ayesha123', 'Ayesha Mahmood', 'ayesha.tax@gmail.com', '0345-4445566', 'Associate', 3),
('family_lawyer', 'mariam123', 'Mariam Raza', 'mariam.family@gmail.com', '0301-5556677', 'Associate', 4);

UPDATE `users` SET `email` = 'senior.partner@gmail.com', `phone` = '0300-1112233', `password` = 'senior123' WHERE `username` = 'senior_partner';
UPDATE `users` SET `email` = 'saleh.bukhari@gmail.com', `phone` = '0321-2223344', `password` = 'saleh123' WHERE `username` = 'associate_1';
UPDATE `users` SET `email` = 'hussain.clerk@gmail.com', `phone` = '0333-3334455', `password` = 'munshi123' WHERE `username` = 'munshi_clerk';
UPDATE `users` SET `email` = 'ayesha.tax@gmail.com', `phone` = '0345-4445566', `password` = 'ayesha123' WHERE `username` = 'associate_tax';
UPDATE `users` SET `email` = 'mariam.family@gmail.com', `phone` = '0301-5556677', `password` = 'mariam123' WHERE `username` = 'family_lawyer';

INSERT IGNORE INTO `clients` (`first_name`, `last_name`, `cnic`, `phone`, `address`, `profession`) VALUES
('Ahmed', 'Ali', '35201-1234567-1', '0300-1234567', 'Gulberg III, Lahore', 'Business Owner'),
('Sara', 'Khan', '34101-7654321-2', '0321-7654321', 'DHA Phase 5, Lahore', 'Software Engineer');

INSERT IGNORE INTO `cases` (`client_id`, `case_number`, `case_year`, `case_title`, `court_tier`, `case_category`, `opposing_party`, `opposing_counsel`, `assigned_lawyer_id`, `stage`) VALUES
(1, 'CRL-LHC-467', 2026, 'Ahmed Ali VS The State', 'Lahore High Court', 'Criminal', 'State / FIA', 'Deputy Prosecutor General', 1, 'Arguments'),
(2, 'CIV-DC-902', 2026, 'Sara Khan VS LDA', 'District & Sessions Court', 'Civil', 'Lahore Development Authority', 'LDA Legal Cell', 2, 'Written Statement');

INSERT IGNORE INTO `case_diary` (`case_id`, `hearing_date`, `hearing_time`, `judge_name`, `court_room`, `fixed_for`, `interim_order`) VALUES
(1, '2026-05-20', '09:30:00', 'Justice Mansoor Ali Shah', 'Courtroom No. 2', 'Arguments', 'Bail application argued partially. Adjourned for missing record submission.'),
(2, '2026-05-25', '11:00:00', 'Judge Mohsin Raza', 'Room 14, Sessions Court', 'Written Statement', 'Awaiting reply file coordinates from LDA legal department.');

INSERT IGNORE INTO `finances` (`case_id`, `transaction_type`, `amount`, `description`, `payment_status`, `transaction_date`) VALUES
(1, 'Retainer Fee', 150000.00, 'Advance retainer balance for high court criminal writ', 'Paid', '2026-05-01'),
(1, 'Expense', 3500.00, 'High Court ticket fees and official stamp papers', 'Paid', '2026-05-02'),
(2, 'Retainer Fee', 80000.00, 'Civil suit registry deposit fee', 'Partially Paid', '2026-05-10');
