/* CDC's own words about datasets that ended.
   How they were checked: Claude, an AI assistant, found them, and software matched the nine "closes" notes
   word for word against CDC's pages. The author approved closing those nine, and read
   the notes on CDC's pages on December 24, 2026. That covers only those nine, not the other entries here.
   The site, the backup copy and the weekly job all read this file.
   words   exact text from CDC, in one or more pieces
   where   where on CDC's listing it appears
   end     the end date those words give, or null if they give none
   closes  true: approved by the author, and it makes the dataset Closed, unless data arrived after the end date.
   finished  true: the author decided on December 29, 2026 that this dataset covers a finished period. It is Closed
           even while on schedule, as long as CDC's title still has these words.
           Without either, the entry is evidence for a dataset that rules.js closes. Words from a description also
           do the closing: rules.js looks for these exact words there, and for no others. */
(function(){
/* through: the last data change the author accepted, for a dataset whose data changed just after its end date.
   Any later change makes the note stop counting. */
const NOTES={
 '3pbe-qh9z':{"words": ["This dataset is no longer being updated as of May 12, 2023."], "where": "Featured Content card", "end": "2023-05-12", "closes": true},
 '5i5k-6cmh':{"words": ["This dataset is no longer being updated as of May 12, 2023."], "where": "Featured Content card", "end": "2023-05-12", "closes": true},
 '8xkx-amqh':{"words": ["This dataset is no longer being updated as of May 12, 2023."], "where": "Featured Content card", "end": "2023-05-12", "closes": true},
 '9b5z-wnve':{"words": ["This dataset is no longer being updated as of October 13, 2023."], "where": "Featured Content card", "end": "2023-10-13", "closes": true},
 'hwk8-wu83':{"words": ["This dataset is no longer being updated as of October 13, 2023."], "where": "Featured Content card", "end": "2023-10-13", "closes": true, "through": "2023-10-14"},
 'jk8p-fqhn':{"words": ["This dataset is no longer being updated as of May 12, 2023."], "where": "Featured Content card", "end": "2023-05-12", "closes": true},
 'km4m-vcsb':{"words": ["This dataset is no longer being updated as of May 12, 2023."], "where": "Featured Content card", "end": "2023-05-12", "closes": true},
 'rh2h-3yt2':{"words": ["This dataset is no longer being updated as of May 12, 2023."], "where": "Featured Content card", "end": "2023-05-12", "closes": true},
 'unsk-b7fc':{"words": ["This dataset is no longer being updated as of May 12, 2023."], "where": "Featured Content card", "end": "2023-05-12", "closes": true},
 '2ew6-ywp6':{"words": ["As of September 12, 2025, this dataset is archived, and no new data will be added."], "where": "description", "end": "2025-09-12"},
 '2vpi-n544':{"words": ["These data have been archived to provide historical demographic trend data for COVID-19 vaccine recipients"], "where": "description", "end": null},
 '367e-pucc':{"words": ["Preliminary Estimates of Visits to Health Centers in the United States, January 2022-December 2025"], "where": "title", "end": null},
 '39z2-9zu6':{"words": ["After May 3, 2024, this dataset will no longer be updated"], "where": "description", "end": "2024-05-03"},
 '3nnm-4jni':{"words": ["Reporting of Aggregate Case and Death Count data was discontinued May 11, 2023", "Although these data will continue to be publicly available, this dataset will no longer be updated."], "where": "description", "end": "2023-05-11"},
 '3rge-nu2a':{"words": ["These data were posted on October 21, 2022, archived on November 18, 2022, and revised on February 22, 2023."], "where": "description", "end": "2022-11-18"},
 '4zxn-f9dq':{"words": ["No longer updated (dataset archived)"], "where": "update frequency field", "end": null},
 '54ys-qyzm':{"words": ["These data will no longer be updated after May 2023."], "where": "description", "end": "2023-05"},
 '7dk4-g6vg':{"words": ["After May 3, 2024, this dataset will no longer be updated"], "where": "description", "end": "2024-05-03"},
 '7pvw-pdbr':{"words": ["As a result, the Aggregate Case and Death Surveillance System will be discontinued.", "Although these data will continue to be publicly available, this dataset will no longer be updated."], "where": "description", "end": null},
 '82ci-krud':{"words": ["After May 3, 2024, this dataset will no longer be updated"], "where": "description", "end": "2024-05-03"},
 '8396-v7yb':{"words": ["Although these data will continue to be publicly available, this dataset has not been updated since October 20, 2022."], "where": "description", "end": "2022-10-20"},
 '9t9r-e5a3':{"words": ["After May 3, 2024, this dataset will no longer be updated"], "where": "description", "end": "2024-05-03"},
 '9cpv-whbv':{"words": ["Weekly counts of deaths from all causes by jurisdiction, 2015-2019"], "where": "title", "end": null, "finished": true},
 'a92y-5zud':{"words": ["(Archived)"], "where": "title", "end": null},
 'aemt-mg7g':{"words": ["After November 1, 2024, this dataset will no longer be updated"], "where": "description", "end": "2024-11-01"},
 'akn2-qxic':{"words": ["After May 3, 2024, this dataset will no longer be updated"], "where": "description", "end": "2024-05-03"},
 'ar8q-3jhn':{"words": ["2022–2023 Nationwide Blood Donor Seroprevalence Survey Combined Infection- and Vaccination-Induced Seroprevalence Estimates"], "where": "title", "end": null},
 'b4ji-baqh':{"words": ["No longer updated (dataset archived)"], "where": "update frequency field", "end": null},
 'b58h-s9zx':{"words": ["Never"], "where": "update frequency field", "end": null},
 'be57-s94j':{"words": ["(Archived)"], "where": "title", "end": null},
 'bxq8-mugm':{"words": ["Monthly Counts of Deaths by Select Causes, 2014-2019"], "where": "title", "end": null},
 'ch5i-63ve':{"words": ["Never"], "where": "update frequency field", "end": null},
 'ci7c-73kg':{"words": ["Forecasts for COVID-19 cumulative and incident deaths were discontinued in March 2023."], "where": "description", "end": "2023-03"},
 'd6p8-wqjm':{"words": ["These data were posted on October 21, 2022, archived on November 18, 2022, and revised on February 22, 2023."], "where": "description", "end": "2022-11-18"},
 'dt66-w6m6':{"words": ["Reporting of Aggregate Case and Death Count data was discontinued May 11, 2023", "Although these data will continue to be publicly available, this dataset will no longer be updated."], "where": "description", "end": "2023-05-11"},
 'e4ec-z5aa':{"words": ["DQS Estimate of Emergency Department Visits in the United States, 2016-2022"], "where": "title", "end": null},
 'egm8-9wq7':{"words": ["This is the historical archived data related to the LTC Program and represents data that was shown on COVID Data Tracker through September 30, 2021."], "where": "description", "end": null},
 'g653-rqe2':{"words": ["As of September 12, 2025, this dataset is archived, and no new data will be added."], "where": "description", "end": "2025-09-12"},
 'gebw-t5b7':{"words": ["(Archived)"], "where": "title", "end": null},
 'gxj9-t96f':{"words": ["After October 13, 2022, this dataset will no longer be updated"], "where": "description", "end": "2022-10-13"},
 'hdja-ybdg':{"words": ["(Archived)"], "where": "title", "end": null},
 'hrdz-jaxc':{"words": ["No longer updated (dataset archived)"], "where": "update frequency field", "end": null},
 'jgk8-6dpn':{"words": ["This dataset will receive a final update on June 1, 2023"], "where": "description", "end": "2023-06-01"},
 'mtc3-kq6r':{"words": ["2020-2021 Nationwide Blood Donor Seroprevalence Survey Infection-Induced Seroprevalence Estimates"], "where": "title", "end": null},
 'n8mc-b4w4':{"words": ["Reporting of new COVID-19 Case Surveillance data will be discontinued July 1, 2024", "Although these data will continue to be publicly available, the dataset will no longer be updated."], "where": "description", "end": "2024-07-01"},
 'njmz-dpbc':{"words": ["Reporting of Aggregate Case and Death Count data was discontinued on May 11, 2023", "Although these data will continue to be publicly available, this dataset will no longer be updated."], "where": "description", "end": "2023-05-11"},
 'nra9-vzzn':{"words": ["Although these data will continue to be publicly available, this dataset has not been updated since October 20, 2022."], "where": "description", "end": "2022-10-20"},
 'p4r5-qsgs':{"words": ["(Archived)"], "where": "title", "end": null},
 'pjb2-jvdr':{"words": ["(Archived)"], "where": "title", "end": null},
 'pwn4-m3yp':{"words": ["This dataset will receive a final update on June 1, 2023"], "where": "description", "end": "2023-06-01"},
 'ukww-au2k':{"words": ["These data were posted on October 21, 2022, archived on November 18, 2022, and revised on February 22, 2023."], "where": "description", "end": "2022-11-18"},
 'uzn2-cq9f':{"words": ["(Archived)"], "where": "title", "end": null},
 'vbim-akqf':{"words": ["Reporting of new COVID-19 Case Surveillance data will be discontinued July 1, 2024", "Although these data will continue to be publicly available, the dataset will no longer be updated."], "where": "description", "end": "2024-07-01"},
 'w9g9-rj4y':{"words": ["This data is no longer being updated."], "where": "description", "end": null},
 'whhs-7a5d':{"words": ["Not updated"], "where": "update frequency field", "end": null},
 'wi5c-cscz':{"words": ["2020-2021 Nationwide Blood Donor Seroprevalence Survey Combined Infection- and Vaccination-Induced Seroprevalence Estimates"], "where": "title", "end": null},
 'xwa7-cukt':{"words": ["No longer updated (dataset archived)"], "where": "update frequency field", "end": null},
 'ype6-idgy':{"words": ["After November 1, 2024, this dataset will no longer be updated"], "where": "description", "end": "2024-11-01"},
 'yviw-z6j5':{"words": ["Reporting of Aggregate Case and Death Count data was discontinued on May 11, 2023", "Although these data will continue to be publicly available, this dataset will no longer be updated."], "where": "description", "end": "2023-05-11"}
};
/* Not rated, and why. */
const UNRATED={
 '9dzk-mvmi':'CDC lists its schedule as “irregular” in two fields and weekly in a third, so it is not rated.'
};
/* Sentences in a description that sound like an ending but are about something else. Set aside by the author on December 24, 2026.
   They close nothing and rate nothing. The weekly job stays quiet about these exact sentences only: it lists the dataset again if one changes or a new one appears. */
const SET_ASIDE={
 '5c6r-xi2t':["*Vaccination data updates for the 2024-2025 respiratory illness season ended on May 2, 2025."],
 'gvsb-yw6g':["On May 11, 2023, CDC discontinued utilizing the COVID electronic laboratory reporting (CELR) platform as the primary laboratory source of COVID-19 results.","These data are archived at health.data.gov."]
};
const Notes={NOTES,UNRATED,SET_ASIDE};
if(typeof module!=='undefined'&&module.exports)module.exports=Notes;else globalThis.Notes=Notes;
})();
