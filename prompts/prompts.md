# AI session index

Keep each assessment session's complete, original conversation export in this folder or add its public share link. Preserve the original format, wording and order. The brief permits redacting credentials, personal information and local paths. If a tool cannot export or store a session, paste the complete conversation into a file here and identify the tool.

| Session | Tool | History |
| --- | --- | --- |
| 11 December 2026 · Assessment planning, Sprint 1 and Sprint 2 handoff | OpenAI Codex | Native Markdown export pending (`sprint-1-codex.md`). Available [conversation and activity snapshot](sprint-1-codex.jsonl). |
| Sprint 2 · Booking, event management and search | OpenAI Codex | [Chronological user prompts](#sprint-2-prompts) |

The snapshot runs from the opening assessment prompt through the request to save this chat. It includes 19 user messages, 57 assistant messages and 229 activity records in chronological order. Each of the 305 JSONL lines was copied byte-for-byte from the native Codex session file. This is a selection of conversation and activity records from that file. Internal runtime records are excluded.

## Sprint 2 prompts

Sprint 2 closed on 11 December 2026. The final local suite passed all 51 tests. Deployment and the deployment smoke test move to Sprint 3.

User prompts from this Codex chat, in chronological order.

1. continue sprint 2 , do you have context or need it ? tell me

2. ok lets test invalid ticket quantities, insufficient seats and past events next. check that failed bookings leave seats unchanged and no booking is saved. walk me through red-green-refactor and push small commits with codex only in the trailer

3. ok lets test concurrent booking next. two users try to book the last seat simultaneously, one gets 201 and the other 409, only one booking is saved and zero seats remain. walk me through TDD and push small commits with codex only in the trailer , also give a little more detailed commits description , jsut 1.5x of current you are giving

4. ok lets test transaction rollback next. simulate a failed booking insert after deducting seats, check the original seat count is restored and no booking is saved. walk me through TDD and push small commits with codex only in the trailer

5. ok lets do my bookings next. implement GET /api/bookings/me and test that two logged-in users can only see their own bookings. walk me through TDD and push small commits with detailed descriptions and codex only in the trailer

6. ok lets do cancellation next. test that only the owner can cancel before the event starts, the booking is marked cancelled and seats are restored only once. walk me through TDD and push small commits with detailed descriptions and codex only in the trailer

7. ok lets do the booking frontend next. let a logged-in user pick an upcoming event, choose a ticket quantity and book it, then show the updated seats. walk me through TDD and push small commits with detailed descriptions and codex only in the trailer

8. before proceeding furthur give me a checklist of sprint 2 , what have been finished and what is yet to be done

9. ok lets do the My Bookings screen next. let a logged-in user open it from the dashboard and see their event name, ticket quantity, purchase total and status. walk me through TDD and push small commits with detailed descriptions and codex only in the trailer

10. ok lets do cancellation from My Bookings next. show Cancel only for confirmed bookings before the event starts, then show cancelled status and restored seats on the dashboard. walk me through TDD and push small detailed commits with codex only in the trailer

11. ok lets do admin event editing next. test that only an admin can update an event, duplicate codes return 409 and changing the price keeps existing receipt totals intact. walk me through TDD and push small detailed commits with codex only in the trailer

12. guide me how can i login as admin

13. is there role based acceccced additional buttons for admin , as i cannot see any right now ,

14. ok lets do the admin create and edit forms next. let me create and edit events from the dashboard when i log in as admin, and hide those controls for regular users. walk me through TDD and push small detailed commits with codex only in the trailer

15. ok lets do admin event deletion next. let an admin delete an event from the dashboard, hide it from upcoming events and preserve existing booking history. walk me through TDD and push small detailed commits with codex only in the trailer

16. ok lets do add seats next. let only an admin add a positive whole number of seats from the dashboard, reject invalid quantities and test that a sold-out event becomes bookable again. walk me through TDD and push small detailed commits with codex only in the trailer

17. ok lets do event search next. let me filter upcoming events on the dashboard by name, venue, category, date range and price range. test combined filters and range boundaries. walk me through TDD and push small detailed commits with codex only in the trailer

18. ok lets test the remaining booking edge cases next. keep the dashboard open while an event starts or another user takes the last seat, and check what the buyer sees. walk me through TDD and push small detailed commits with codex only in the trailer

19. ok so till now , end the sprint 2 , and add the sprint 2 prompts to prompts.md file , we will do futhur deployment and all in sprint 3 , just for now add the promts to the file and commit

20. ok so till now , end the sprint 2 , and add the sprint 2 prompts to prompts.md file , we will do futhur deployment and all in sprint 3 , just for now add the promts to the file and commit
