// Scheduled emails. Edit copy and dates here. Each runs once per pledger, only inside its send window.
// Jan 3, 2027 noon ET = 17:00 UTC. Confirm the convening date in mid-December before launch.
import { esc, site } from "./util.mjs";
import { p, btn, repsBlock, shareUrl, message } from "./mail.mjs";

export const campaigns = [
  {
    id: "week-out",
    sendAt: "2026-12-27T15:00:00Z",
    expireAt: "2027-01-01T00:00:00Z",
    build(rec, h) {
      const url = shareUrl(rec.code);
      return message(rec, h, {
        subject: "One week until we pray together",
        heading: "One week to go",
        bodyHtml:
          p(`Hi ${esc(rec.firstName)}, on <strong>Sunday, January 3, 2027</strong>, when the new Congress convenes at noon ET, Americans across the country will pray for the nation's health and strength, for wise and sound decisions by lawmakers of every party, and for continued blessings on our country.`) +
          p(`The best thing you can do this week is invite a few people: your family, your friends, your church. Send them your personal link:`) +
          btn(url, "Invite your people") + p(`<a href="${esc(url)}">${esc(url)}</a>`),
        text: `Hi ${rec.firstName}, one week until we pray together on Sunday, January 3, 2027 (noon ET). Invite your family, friends and church with your personal link: ${url}`,
      });
    },
  },
  {
    id: "day-of",
    sendAt: "2027-01-03T13:00:00Z",
    expireAt: "2027-01-03T16:30:00Z",
    build(rec, h) {
      return message(rec, h, {
        subject: "Today at noon ET: let's pray for our country",
        heading: "Today we pray",
        bodyHtml:
          p(`Hi ${esc(rec.firstName)}, today the new Congress convenes at noon ET. Take a few minutes, wherever you are, to pray for our country.`) +
          p(`<em>Gracious God, bless our nation with health and strength. Give wisdom and sound judgment to those who lead, of every party. Keep us humble, united in purpose, and grateful for the blessings we have received. Amen.</em>`) +
          p(`Use your own words or tradition. All are welcome.`) +
          repsBlock({ note: "The new Congress is sworn in today, so the official lookups may still show outgoing members until they update. Please check again in a few days." }) + btn(site(), "Invite others to pray"),
        text: `Hi ${rec.firstName}, today at noon ET the new Congress convenes. Please take a few minutes to pray for our country and for its leaders of every party. ${site()}`,
      });
    },
  },
  {
    id: "thank-you",
    sendAt: "2027-01-04T15:00:00Z",
    expireAt: "2027-01-07T00:00:00Z",
    build(rec, h, ctx) {
      const n = Number(ctx.count || 0).toLocaleString("en-US");
      return message(rec, h, {
        subject: "Thank you for praying",
        heading: "Thank you",
        bodyHtml:
          p(`Hi ${esc(rec.firstName)}, thank you for praying with us. <strong>${n}</strong> Americans pledged to pray for our country on Day One.`) +
          p(`Prayer for our leaders doesn't end on one day. If you'd like, keep praying for them by name through the year.`) +
          p(`<strong>Now that the new Congress is sworn in,</strong> look up your two senators and your representative again, since some seats changed hands on January 3.`) +
          repsBlock({ note: null }),
        text: `Hi ${rec.firstName}, thank you for praying with us. ${n} Americans pledged to pray for our country on Day One.`,
      });
    },
  },
];
