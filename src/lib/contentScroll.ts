export const CONTENT_SCROLL_ID = 'app-content';

export function scrollContentToTop() {
  const content = document.getElementById(CONTENT_SCROLL_ID);
  if (content) content.scrollTop = 0;
}
