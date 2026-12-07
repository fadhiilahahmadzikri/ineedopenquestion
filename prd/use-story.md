User Stories — Voice-Based Interview System
1. Product Overview# Voice-Based Online Interview System

I want to build an online interview feature, but without relying on video conferencing tools like Zoom. Instead, the entire interview should be conducted through voice input. Think of it as a Google Forms-like experience, except users provide their answers by speaking rather than typing. The system will then provide speech-to-text transcription so their spoken answers can also be represented as text.

The overall concept should be **agnostic and reusable**, not specifically tied to a clinic or any particular business domain. The questions should come entirely from a JSON input, allowing the same interview harness to be used for different purposes without hardcoding questions or business-specific logic into the application.

One important part of the system is how it handles questions that involve decisions. Some questions are inherently binary, such as yes or no, have you or have you not, true or false, or any other situation with two possible answers. These answers determine how the interview should proceed. A positive or supporting answer should lead to one branch, while a negative answer should lead to another. In other words, the interview flow should be able to branch intelligently based on the user's responses rather than simply displaying questions in a fixed sequence.

For example, consider a question like, *"Have you ever searched for information about the clinic online before seeking treatment?"* The user can answer either that they have or that they have not. Depending on their answer, the system should determine which follow-up question is relevant. If they have never searched for information online, for instance, the interview should follow the corresponding branch and present an appropriate next question. The actual questions and branching paths should remain configurable through the JSON input.

As for the user experience, I want the interface to be extremely simple and family-friendly. The target audience should be able to understand and use it regardless of their technical background. For now, the questions can remain straightforward, similar to the examples in the initial concept. There is no need to introduce complicated interactions or unnecessarily sophisticated terminology.

The rough interface flow is illustrated in the attached Excalidraw sketch. On the first screen, the system displays a question such as *"May I know your name?"* Instead of showing a text field, the user is presented with a microphone button and can simply speak their answer.

Once the user starts answering, a bottom drawer or modal should appear to indicate that voice recording is in progress. This drawer should have a small drag handle at the top, a visual representation of the recorded audio, such as a waveform, and an automatically generated speech-to-text caption. There should also be a **"Finish Answer"** button. This sketch is only intended to communicate the interaction and general layout, rather than define the final visual implementation.

When the user finishes their answer, the system should move to the next step. However, before proceeding, I am considering adding a simple confirmation question to make sure the captured answer is correct. For example, the interface could ask whether the user wants to change their answer, with two straightforward options: **"Yes, change it"** or **"No, keep it."** This allows users to replace an answer when the transcription or response does not reflect what they intended to say.

I initially considered presenting the completed responses in an accordion-style layout, where users could review their answers and edit previously submitted responses. Another approach would be to ask for confirmation immediately after each answer is finished, as described above. Both approaches are part of the current design exploration, with the main intention being to give users a straightforward way to review and correct their answers.

Because most users will access this project from their phones, the entire interface should be designed primarily around a **mobile screen layout**. The question, microphone interaction, recording drawer, transcription caption, and confirmation controls should all feel natural on a phone rather than simply adapting a desktop-oriented interface to a smaller screen.

For the visual direction, I want to move away from the handwritten, dashed-line appearance of the Excalidraw sketch. That sketch is only a rough representation of the interaction flow. The actual interface should use a clean, restrained design similar to **shadcn/ui with the Zinc theme**, using the **Geist system font**. It should feel like a proper, polished application while keeping the overall experience minimal and easy to understand.

Finally, all interview responses should be stored in a database. I do not need an unnecessarily complicated database setup for this project, so **Supabase** would be a suitable choice. Although the project should remain relatively straightforward to set up and maintain, I still want the underlying implementation to be production-grade. The goal is not to build something disposable or merely experimental, but to have a reliable, reusable voice-based interview system without spending excessive effort managing infrastructure.Ya, jadi di sini aku pengen buat fitur wawancara online ya. Tapi saya malas nge-zoom. Jadi ide saya tuh input voice saja. Gitu. Jadi kayak Google Form cuman inputnya bukan teks. Tapi voice saja. Nanti kita provide teks nanti kita provide speech to text lah. Nah, jadi kayak gini gambarannya, oke? Jadi kalau kita perhatikan di sini kan untuk sebenarnya agnostik aja lah ya, nggak harus ke konteks klinik juga. Pada dasarnya mau jadikan harness agnostik aja, nanti input pertanyaannya berdasarkan JSON inputan saja. Nah, jadi kan gini, kalau dari flow-nya ini itu kan sebenarnya terpetakan kalau dari flowchart-nya itu kan iya dan tidak ya, pernah dan belum pernah. Pokoknya dua pertanyaan yang sifatnya itu berdasarkan decision. Kalau pertanyaannya itu pendukung berarti kan iya, kalau tidak ya berarti kan nggak mendukung gitu kan ya. Ya pokoknya kan jawaban itu kan sebenarnya pro dan kontra kan ya, cuman ada dualitas doang, iya dan tidak, false dan true kayak gitu. Nah, jadi ya kita nge-branching itu smart gitu loh. Pokoknya gini lah, jadi nanti dari pertanyaan-pertanyaan ini itu nanti kita masukkan ke sebuah sistem yang sangat sederhana, family friendly banget karena target audiens kita itu orang-orang goblok sekalipun juga paham. Jadi item questionnya itu ya untuk sekarang itu ya apa adanya kayak gini aja dulu gitu ya. Dan item questionnya itu family friendly mungkin. Nih contohnya ya, nih kalau saya scratching gitu ya, nah misalkan contoh nih, screen pertama itu ya dia nanya lah, boleh tahu siapa nama kamu gitu kan. Nah habis itu inputannya bukan pakai teks tapi pakai voice. Gitu ya. Nah, jadi nanti kayak gini lah gambarannya. Karena nanti yang buka project kita ini tuh mayoritas itu di HP. Jadi layoutnya itu layout HP. Begitu, oke. Nah, di sini ada jawaban. Nah, pas dia ngejawab gini, nanti ada modal atau drawer yang muncul. Kayak gini, oke. Drawer knobs, ada knobsnya. Ini gambaran aja ya, atau juga saya nge-scratching ini tuh di X kali draw. Nah, seperti ini. Nah, kemudian ada tombol sudahinya juga. Di sini ada tombol sudahinya. Nah, kalau udah sudahi, ya udah. Lanjut ke step selanjutnya. Itu pertanyaan selanjutnya. Gitu. Ya kurang lebihnya kayak gitu sih. Nah, ya sesuai dengan questionnya apa kayak gitu. Nah, nanti ketika udah selesai, nih, iterasinya. Ya udah nanti ada kayak akordeon hasil jawaban dia, dan bisa diubah. Untuk jawabannya dia, maksudnya mengganti jawaban yang sebelumnya gitu. Atau gini aja deh, pas disudahi jawaban itu dikasih pertanyaan lagi. Gitu, dikasih pertanyaan lagi, misalkan apakah jawaban Anda sudah benar? Atau mau diganti lagi gitu, misalkan contoh. Ya udah kayak gitu, oke. Nah, kemudian untuk pertanyaan-pertanyaan yang kiranya butuh decision, kayak pernah atau belum pernah, pokoknya kan pernah atau belum pernah, hitam atau putih, true atau false, itu kan percabangan ya, need decision gitu. Nah, itu ditanya dulu gitu loh, gitu. Item interceptornya, misalkan kayak gini contoh ya, pernah mencari info klinik lewat internet sebelum berobat. Nah, itu pernah. atau belum pernah. Kalau belum pernah, maka seperti apa? Branchingnya, apa pertanyaannya yang mau ditanya lagi gitu kira-kira. Oke. Nah, jadi seperti itu, oke. Nah, jadi seperti itu. Nah, itu nanti disimpannya di database. Database sederhana aja lah. Orang cuman voice aja gitu kan ya. Kita pakai apa ya? Pakai database apa ya yang kiranya itu pakai Supabase aja lah. Orang ini cuman untuk project sederhana aja, cuman bukan sederhana juga sih sebenarnya, production grade juga sebenarnya, cuman saya nggak mau setup mati-matian gitu. Saya pengen pakai Supabase aja lah, Supabase. Gitu, oke.
The product is a reusable, voice-based online interview system. It provides a Google Forms-like interview experience, but users answer questions by speaking instead of typing. Their spoken answers are transcribed into text so they can review what the system captured.
The interview experience must be domain-agnostic. It should not contain clinic-specific assumptions or hardcoded questions. The questions and their decision paths are supplied through JSON input, allowing the same interview interface to support different interview purposes.
The primary experience is designed for mobile users. The interface should be simple and family-friendly, with a polished visual style inspired by shadcn/ui's Zinc theme and the Geist system font.
Interview responses are stored in Supabase. The implementation should remain straightforward to set up and maintain while meeting production-quality expectations.
2. User and System Roles
Interview participant: The person who answers the interview questions through voice input.
Interview configuration: The JSON-provided set of questions and branching rules that determines the interview flow.
Interview system: Presents questions, captures voice answers, displays speech-to-text transcriptions, handles answer confirmation, follows decision branches, and stores responses.
No authentication roles, administrator workflows, or question-authoring interface are defined in the current requirements.
3. User Stories and Acceptance Criteria
US-01 — Start an interview and view the current question
As an interview participant, I want to see one question at a time so that I can focus on answering without being overwhelmed by the entire interview.
Acceptance criteria
The system displays the current question clearly.
The interview begins with the first question defined by the supplied JSON input.
The participant does not need to navigate a long, fixed questionnaire manually.
The next question is determined by the configured interview flow and the participant's answer where branching applies.
US-02 — Answer a question using voice input
As an interview participant, I want to answer a question by speaking so that I do not have to type my response.
Acceptance criteria
The question screen provides a microphone control as the primary answer input.
The participant can use the microphone control to provide a spoken answer.
The interview answer interaction is voice-based rather than a conventional text-entry form.
The interface is designed primarily for mobile screens.
US-03 — View the recording and its transcription
As an interview participant, I want to see that my voice is being captured and view its automatically generated transcription so that I can understand what the system has recorded as my answer.
Acceptance criteria
Starting an answer opens a bottom drawer or modal for the recording interaction.
The drawer has a visible drag handle.
The drawer displays a visual representation of the captured audio, such as a waveform.
The drawer displays the speech-to-text transcription as a caption.
The recording interface includes a clear Finish Answer action.
The drawer and its controls remain usable on a mobile screen.
US-04 — Finish an answer and continue through the interview
As an interview participant, I want to finish recording my answer and proceed to the next step so that I can complete the interview one question at a time.
Acceptance criteria
The participant can explicitly finish the current answer using the Finish Answer action.
Finishing the answer ends the current answer-entry interaction.
The system presents the answer-confirmation step before moving forward, as described in US-05.
After the answer is confirmed, the system proceeds according to the configured interview flow.
US-05 — Confirm or replace an answer
As an interview participant, I want to confirm whether the captured answer is correct or replace it so that an inaccurate transcription or response does not have to remain in the interview.
Acceptance criteria
After the participant finishes an answer, the system asks whether they want to change it.
The confirmation provides two clear choices: Yes, change it and No, keep it.
Choosing Yes, change it allows the participant to provide the answer again.
Choosing No, keep it accepts the current answer and allows the interview to continue.
The wording is simple and understandable to participants with different levels of technical familiarity.
US-06 — Answer decision-based questions
As an interview participant, I want to answer questions with clear alternatives, such as yes or no or have or have not, so that the system can determine the relevant next question.
Acceptance criteria
Questions that require a decision can represent two possible outcomes, such as yes/no or true/false.
The system uses the participant's answer to select the corresponding configured branch.
A positive or supporting answer follows its configured path; a negative or non-supporting answer follows its configured path.
The system does not assume that every question has a binary answer. Branching is applied where the supplied interview configuration defines a decision.
The system presents the next relevant question rather than continuing through unrelated questions in a fixed sequence.
US-07 — Load questions and branching rules from JSON
As the owner of an interview configuration, I want the interview questions and their branching rules to be supplied through JSON so that the interview system can be reused for different domains without hardcoding domain-specific content.
Acceptance criteria
The interview content is provided as JSON input.
The system uses the supplied configuration to determine which question to display.
Decision-based questions use the branching rules supplied in the configuration.
The interview interface does not depend on clinic-specific terminology, questions, or workflows.
Adding or changing interview content should be handled through configuration rather than by embedding those questions directly into the interface.
The exact JSON schema is not specified by the current requirements and must be defined separately.
US-08 — Review and edit interview answers
As an interview participant, I want to review answers I have already provided and correct them when necessary so that I can ensure my responses reflect what I intended to say.
Acceptance criteria
Previously provided answers should be reviewable.
The participant should have a way to replace an earlier answer.
The current concept considers an accordion-style answer summary as one possible way to present completed answers.
The final choice between an accordion-based review and the immediate confirmation flow in US-05 remains a design decision. The implementation should not assume that both patterns are required.
US-09 — Store interview responses
As the owner of the interview system, I want interview responses to be stored in a database so that submitted answers are retained beyond the current interface session.
Acceptance criteria
Interview responses are persisted in Supabase.
The stored response represents the participant's answer to the relevant interview question.
The speech-to-text transcription is available as the textual representation of the spoken answer.
The system should retain the relationship between an answer and the question it belongs to, so responses can be reviewed in the context of the interview.
The current requirements do not specify whether the original audio recording must also be stored. Audio persistence should not be assumed.
4. High-Level Interview Flow
The system receives the interview questions and branching rules from JSON input.
The participant sees the first question.
The participant taps the microphone control and speaks their answer.
A bottom drawer or modal appears, showing the recording state, an audio visualization, the generated transcription, and the Finish Answer action.
The participant finishes the answer.
The system asks whether the participant wants to change the answer.
Yes, change it: The participant records the answer again.
No, keep it: The current answer is accepted.
The system determines the next question from the configured flow. For decision-based questions, it follows the branch matching the participant's answer.
The process continues until the configured interview flow is complete.
Interview responses are stored in Supabase and should be available for review.
5. UX and Visual Requirements
Mobile-first: Most participants are expected to access the interview from a phone. Design the primary layout for mobile screens.
One question at a time: Keep the participant focused on the current question and its answer interaction.
Family-friendly language: Use straightforward wording and avoid technical terminology in participant-facing interactions.
Voice-first interaction: Use the microphone as the primary answer input. Speech-to-text provides a readable representation of the spoken answer.
Clear recording state: Make the recording drawer, audio visualization, transcription, and finish action easy to understand.
Visual direction: Use a clean interface inspired by shadcn/ui with the Zinc theme and Geist system font.
Reference sketch: The supplied Excalidraw image communicates the rough sequence and interaction layout. Its dashed borders and handwritten styling are not part of the desired final visual design.
6. Technical and Architectural Constraints
Domain-agnostic: Do not couple the interview harness to a clinic or another specific business domain.
Configuration-driven: Questions and decision branches come from JSON input, not hardcoded interface content.
Persistence: Use Supabase for interview response storage.
Production quality: Keep the implementation reliable and suitable for production while avoiding unnecessary infrastructure and setup complexity.
No video-conferencing dependency: The interview is conducted through voice input; a Zoom-like video-call experience is not part of the intended product.
7. Open Decisions and Unspecified Requirements
The following details are not settled by the current concept and should not be invented as implementation requirements:
The exact JSON schema for questions, answer types, and branching rules.
The speech-to-text provider or implementation approach.
Whether original audio recordings should be stored, or only the transcribed answers.
Whether answer review should use an accordion, immediate confirmation after every answer, or a combination. The current interaction sketch illustrates immediate confirmation, while the accordion is an alternative considered for reviewing completed answers.
The exact interview completion screen and any post-interview actions.
Authentication, participant identification, access control, and data-retention policies.
These decisions can be defined separately without changing the core product direction: a mobile-first, voice-based, JSON-configured, domain-agnostic interview system with speech-to-text and Supabase persistence.