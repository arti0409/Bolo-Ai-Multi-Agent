# Boloबोल - Web Hosting Deployment Guide

Since the Bolo application has been fully converted to a **serverless client-side application**, the entire system runs inside the user's web browser. All databases (`localStorage`) and AI orchestration agents run on the client.

This means you can host the website for **100% free** on trusted, secure static hosting services.

Below are step-by-step instructions for deploying to **GitHub Pages** and **Google Firebase Hosting** (under Google Cloud).

---

## Option 1: Deploy to GitHub Pages (Recommended - Easiest & Free)

GitHub Pages provides free web hosting directly from your GitHub repository.

### Steps:
1. **Initialize a Git Repository** (if not already done):
   Open a terminal in the root of `capstone project` and run:
   ```bash
   git init
   git add .
   git commit -m "Initialize Bolo project files"
   ```

2. **Create a Remote Repository on GitHub**:
   - Go to [GitHub](https://github.com/) and create a new repository (e.g. named `bolo-language-tutor`).
   - Copy the remote URL and link it to your local repo:
     ```bash
     git remote add origin <your-github-repo-url>
     git branch -M main
     git push -u origin main
     ```

3. **Deploy the Frontend Directory**:
   Since the website files are inside the `frontend` folder, you can deploy just that subfolder to GitHub Pages. The easiest way is using the `gh-pages` npm package:
   - Install Node.js on your computer (if you don't have it).
   - In your project root terminal, run:
     ```bash
     npm install -g gh-pages
     ```
   - Publish the `frontend` folder:
     ```bash
     gh-pages -d frontend
     ```

4. **Access the Site**:
   - Go to your repository **Settings** on GitHub -> **Pages**.
   - Your site will be published at `https://<your-username>.github.io/bolo-language-tutor/`.
   - Anyone can access this URL!

---

## Option 2: Deploy to Google Firebase Hosting (Trusted & Google Cloud Free Tier)

Firebase is Google Cloud's developer platform. Its hosting tier is extremely fast, trusted, and has an excellent **always-free tier** (up to 10 GB of storage and 360 MB/day of bandwidth).

### Steps:
1. **Create a Firebase Project**:
   - Go to the [Firebase Console](https://console.firebase.google.com/).
   - Click **Add Project** and follow the prompts to create a new project.

2. **Install Firebase CLI**:
   - Open a terminal and run (requires Node.js/NPM):
     ```bash
     npm install -g firebase-tools
     ```
   - Log in using your Google account:
     ```bash
     firebase login
     ```

3. **Initialize Firebase in your Project Directory**:
   - Navigate to your project folder in the terminal and run:
     ```bash
     firebase init hosting
     ```
   - **Configuration Prompts**:
     - *Project Setup*: Select **Use an existing project** and choose the project you created in Step 1.
     - *Public Directory*: Enter `frontend` (this is the folder containing your `index.html`).
     - *Configure as a single-page app*: Select **Yes** (to rewrite all URLs to `/index.html`).
     - *Set up automatic builds and deploys with GitHub*: Select **No** (unless you want CI/CD).
     - *File frontend/index.html already exists. Overwrite?*: Select **No** (Important! Do not overwrite).

4. **Deploy the App**:
   - Run the deploy command:
     ```bash
     firebase deploy
     ```

5. **Access the Site**:
   - The CLI will print your hosting URL, which looks like:
     `https://<your-project-id>.web.app` or `https://<your-project-id>.firebaseapp.com`
   - Share this link with anyone!
