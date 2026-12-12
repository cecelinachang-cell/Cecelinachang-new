# Kelas Saya: the access check in Cece's Apps Script

"Kelas Saya" (/belajar) keeps no buyer list. It asks the Apps Script that already shares class folders after each Lynk payment whether an email can open each class's Drive folder. See `lib/members/access.ts`.

The script lives in Cece's Google account, so adding this needs the owner's yes and Cece's Google login. Add it next to the existing webhook code. Don't replace that code.

## 1. Add this code

```js
// Kelas Saya: answers the website's question "which classes can this email open?"
// POST body: {"key": "<MEMBERS_ACCESS_KEY>", "email": "buyer@gmail.com"}
// Reply: {"ok": true, "slugs": ["bakso-sapi-premium", ...]}
//
// Fill CLASS_FOLDERS with the same folder IDs the webhook shares. The slug is
// the class's address on the website, e.g. cecelinachang.com/kursus/<slug>.
var CLASS_FOLDERS = {
  'bakso-sapi-premium': 'FOLDER_ID',
  'fu-kian': 'FOLDER_ID',
  'go-hiong-roll': 'FOLDER_ID',
  'lapis-legit': 'FOLDER_ID',
  'meat-pie': 'FOLDER_ID',
  'mocha-pandan-sponge': 'FOLDER_ID',
  'ogura-softcake': 'FOLDER_ID',
  'otak-otak': 'FOLDER_ID',
};

function kelasSayaAccess_(body) {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('MEMBERS_ACCESS_KEY');
  if (!key || body.key !== key) return { ok: false, error: 'unauthorized' };
  var email = String(body.email || '').trim().toLowerCase();
  if (!email) return { ok: false, error: 'no email' };

  var slugs = [];
  Object.keys(CLASS_FOLDERS).forEach(function (slug) {
    // One wrong or missing folder ID must not hide the buyer's other classes.
    try {
      var folder = DriveApp.getFolderById(CLASS_FOLDERS[slug]);
      var people = folder.getViewers().concat(folder.getEditors());
      for (var i = 0; i < people.length; i++) {
        if (String(people[i].getEmail()).toLowerCase() === email) {
          slugs.push(slug);
          break;
        }
      }
    } catch (err) {}
  });
  return { ok: true, slugs: slugs };
}
```

## 2. Route the website's request to it

The Lynk webhook already arrives in `doPost(e)`. A request from the website has a `key` field, and Lynk's webhook never does. At the very top of the existing `doPost`, add:

```js
  var parsed = {};
  try { parsed = JSON.parse(e.postData.contents); } catch (err) {}
  if (parsed && parsed.key) {
    return ContentService.createTextOutput(JSON.stringify(kelasSayaAccess_(parsed)))
      .setMimeType(ContentService.MimeType.JSON);
  }
```

## 3. Set the key and deploy

1. In the script: Project Settings → Script Properties → add `MEMBERS_ACCESS_KEY` with a long random text.
2. Deploy → Manage deployments → edit the current web-app deployment → New version → Deploy. Keep the same deployment, so the webhook URL Lynk calls stays the same.
3. In Cece's Vercel → Environment Variables (Production), add `MEMBERS_ACCESS_URL`, the web-app URL ending in `/exec`, and `MEMBERS_ACCESS_KEY`, the same text as step 1.

## Notes

- If the webhook shares single files instead of folders, check `DriveApp.getFileById(id)` the same way.
- Eight folders take about a second to check. The website remembers each answer for 5 minutes.
