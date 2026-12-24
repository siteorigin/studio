---
id: media.hosts
title: Keep large files on Cloudflare R2, Bunny or S3
summary: Connect your own storage to Studio, upload files over 25 MB to it and use them on your site.
aliases:
  - cloud storage
  - CDN
  - Amazon S3
  - Backblaze
  - Wasabi
  - DigitalOcean Spaces
  - object storage
  - host large video
---

A media host is online storage you rent from another company. Use one for videos, recordings and downloads that are over the 25 MB limit in [Assets](help:media.assets). You need an account with the company, and it may charge for storage and traffic.

## Connect a media host to a project {#connect}

This lets you use videos, recordings and other files for visitors to download that you already store with Cloudflare, Bunny or Amazon. A picture in a section still comes from [Assets](help:media.assets).

1. Open **Assets**. Select the title to open its menu and choose **Add connector…**.
2. Choose **Cloudflare R2**, **Bunny Storage** or **S3-compatible storage**.
3. Fill in the details and choose **Connect**. The sections below explain them for each company.

Studio checks that it can open the storage before it saves anything. Your bucket or zone then appears in the same menu under its own name. You can connect several. A bucket or storage zone is the container your files are in.

**Public address (optional)** is where visitors load the files from, such as `https://media.example.com/`. It must start with `https://`. Without one you can manage files here, but you can't use them on the site. To add one later, remove the connector and add it again.

A connection belongs to this project in this folder on this computer. Copies of the project and other people don't get it. Guests in a live session can't open it.

## Set up Cloudflare R2 {#r2}

In Cloudflare, create a bucket and an API token that can read and write R2. To let visitors load the files, connect a custom domain to the bucket or turn on its public development URL. Anyone with a file's address can then open it, so keep only files for your site in that bucket. Cloudflare limits traffic to the development URL and means it for testing, so use a custom domain for a live site.

In Studio, choose **Cloudflare R2** and fill in:

- **Cloudflare API token**: the token you made.
- **Account ID (optional)**: only when the token reaches several accounts, or when Studio says Cloudflare couldn't verify the token. It is 32 letters and digits, on the R2 overview page.

Choose **Find buckets**, select the bucket, check the public address and choose **Connect**. Keep the token active in Cloudflare. If you delete it, the connection stops working.

To use access keys instead, choose **Advanced: enter keys by hand**:

- **Account ID**: as above.
- **Jurisdiction**: **Default**, **European Union** or **FedRAMP**, as chosen when the bucket was made.
- **Bucket**: its name.
- **Access key ID** and **Secret access key**: a key pair for R2.

## Set up Bunny Storage {#bunny}

In Bunny, create a storage zone. To let visitors load the files, connect a pull zone to it. A pull zone is the public side of the storage.

In Studio, choose **Bunny Storage**. Paste your **Bunny account API key**, from Account settings in Bunny, and choose **Find zones**. Select the zone, check the public address and choose **Connect**. The key is used once to find your zones and isn't kept.

To connect one zone without the account key, choose **Advanced: enter keys by hand**:

- **Storage zone**: its name.
- **Main storage region**: the region you chose for the zone, such as **Falkenstein (DE)** or **New York (NY)**.
- **Storage zone password**: from the zone's FTP & API Access page.

## Set up Amazon S3 or another S3 service {#s3}

Many storage companies work the same way as Amazon S3. Choose **S3-compatible storage** and copy these from the company's dashboard:

- **Endpoint**: the service's address, such as `https://s3.us-east-1.amazonaws.com`, with nothing after the host name.
- **Region**: such as `us-east-1`, which Studio uses if you leave it empty.
- **Bucket**: its name.
- **Addressing**: **Path (endpoint/bucket/file)** or **Virtual host (bucket.endpoint/file)**. Try **Path** first. Your service's help says if it needs the other. A bucket with dots in its name needs **Path**.
- **Access key ID** and **Secret access key**: keys that can read and write this bucket.

Add a **Public address** if visitors should load the files. Buckets are often private when new, so check the company's settings for public access.

## Upload and manage files on a media host {#manage}

Open **Assets** and choose the host from the title menu. Open folders by selecting them, and use the path at the top to go back.

Choose **Upload** or drop files on the list to add up to 100 at a time, each up to 1 GB. **New folder** makes a folder. A file with the same name as one already there isn't uploaded, so nothing is overwritten.

Changes here happen on the host at once. They don't wait for you to publish, and Undo doesn't reverse them. If the storage is public, anyone with an uploaded file's address can open it.

The **Actions** button on a file has:

- **Preview**: shows a picture, video or recording in Studio. Selecting the file's name does the same. Other files, such as PDFs, don't have it.
- **Copy public address**: for pasting elsewhere.
- **Open in browser**: opens the public address. This and copying need a public address.
- **Rename**: this changes the address, so pages that use the old one stop showing the file.
- **Replace…**: swaps in another file of the same type at the same address. Pages that use it show the new file.
- **Delete…**: removes it from the host for good. This can't be undone.

Studio can't rename or delete a folder. Do that in the company's own dashboard. If you change files there, choose **Refresh** from the **More** button to see them. A folder shows its first 1,000 items.

If the project is open as read-only, you can look at the files but not upload, rename, replace or delete them. You can't add or remove a connector either.

## Use a hosted file on the site {#use}

In a **Video** or **Audio player** section, in an entry's **Audio** field, or on a link set to **Document**, choose **From a media host…**. Find the file and choose **Use**. Studio puts the file's public address in the field. The button appears when the project has a host connected, but not for guests in a live session. If it has several, pick one under **Media host**. Videos and recordings on a page can't be changed while the [design is locked](help:together.content-mode#blocked).

Video fields take MP4 and WebM files. Audio fields take recordings. A link takes any file and becomes a **Web address** link, so the visitor's browser decides whether to open or download the file.

Image fields don't offer hosted files. Add pictures to Assets instead, where Studio makes [copies for each screen size](help:media.import#responsive-copies).

The site depends on the host from then on. If you delete the file, close the account or turn off public access, visitors can't load it.

## Where your storage keys are kept {#security}

Studio saves the connection's keys in a private file in your user account on this computer. They are never put in the project, its history, an export or the published site, and Studio doesn't show them again. If you turned on encryption for saved keys in App settings, it covers them too.

Use keys that can reach only the bucket you need. Studio also refuses to upload files that look like they hold passwords or keys.

## Disconnect a media host {#disconnect}

Open the host in **Assets**, choose the **More** button and **Remove connector…**. The files stay where they are, and pages that use their addresses keep working. Add the connector again to manage the files from Studio.

To stop access completely, also delete the key or token in the company's dashboard.

## Fix a media host that won't connect {#problems}

- The token or key is refused: copy it again, without spaces, and check it can read and write the storage.
- No buckets or zones are found: the token belongs to another account, or can't see them. For Cloudflare, try the **Account ID**.
- The bucket isn't found, or is in another region: check the name, endpoint and region.
- The host can't be reached: check the address and your internet connection, then choose **Try again**.
- Your hosts are missing from the title menu in **Assets**: choose **List media hosts again** in that menu, if it is there. The line under it says what went wrong.
- The public address leads to your computer or local network: use an address that works on the public internet.
- A file has no public address: the connector was added without one. Remove it and add it again.
- A file or folder name is refused: it can't be empty, contain a slash or backslash, or start or end with a space.
- Studio says your saved connections are damaged: the message names a file to remove from the app's data folder. Remove it, then connect your hosts again. The files on the hosts aren't affected.
- A replacement is refused: it must be the same type, such as MP4 for MP4.
- A video plays in Studio's preview but not on the site: the preview uses your keys. Check that the public address works in a private browser window.
