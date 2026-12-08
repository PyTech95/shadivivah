// True in the bundle built for the Android / iOS app (npm run build:app), false on the website.
// The app shows the same screens with an app bar and bottom tabs instead of the website header and footer.
export const IS_APP = import.meta.env.VITE_APP === '1';
