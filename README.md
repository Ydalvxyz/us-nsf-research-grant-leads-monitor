# US NSF Research & Tech Transfer Grant Leads Monitor

Structured feed of newly funded **US National Science Foundation (NSF)** research grants with **Principal Investigator names, PI email addresses, awardee institutions, obligated dollar amounts, NSF directorates, and project abstracts**, sourced directly from the official NSF Award Search API (`api.nsf.gov/services/v1/awards.json`).

## Who Uses This
- **Scientific Instrument, Lab Equipment & Reagent Sales Teams**: prospect newly funded PIs and labs right after federal grant funds are obligated.
- **Cloud, HPC & Research SaaS Vendors**: target freshly awarded CISE, ENG, BIO, MPS, and TIP directorate projects.
- **Deep-Tech VC Scouts & University Tech Transfer Offices**: monitor emerging robotics, biotech, AI, quantum, and materials-science breakthroughs.

## Key Output Fields
- `awardId`, `title`, `awardDate`, `startDate`, `expirationDate`
- `awardeeName`, `awardeeCity`, `awardeeState`, `awardeeZip`, `awardeePhone`, `ueiNumber`
- `piName`, `piEmail`, `programOfficerName`, `programOfficerEmail`
- `directorateCode`, `directorateName`, `divisionCode`, `programName`, `transactionType`
- `obligatedAmountUsd`, `estimatedTotalAmountUsd`, `abstractText`, `sourceUrl`

## Pay-Per-Event Pricing
- `run-start`: **$0.01** per run
- `nsf-grant-lead-extracted`: **$0.005** per emitted NSF grant lead
