/** Public, clearly labelled demonstration photographs for the Groq vision showcase. */
export const SAMPLE_FAILURE_IMAGES = [
  {
    id: "laptop-screen-damage",
    title: "Laptop display damage",
    description: "Visible dark spots and display irregularities",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/c/c5/YAW_TUBA_FAULTY_LAPTOP_1.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:YAW_TUBA_FAULTY_LAPTOP_1.jpg",
    attribution: "Yaw tuba · Wikimedia Commons · CC0 1.0",
  },
  {
    id: "lcd-panel-damage",
    title: "LCD panel defect",
    description: "Visible abnormal area on a laptop display",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/0/0e/LCD_Crack_of_Laptop_Computer.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:LCD_Crack_of_Laptop_Computer.jpg",
    attribution: "Mr.ちゅらさん · Wikimedia Commons · CC0 1.0",
  },
] as const;

export type SampleFailureImageId = (typeof SAMPLE_FAILURE_IMAGES)[number]["id"];

export function getSampleFailureImage(id: string) {
  return SAMPLE_FAILURE_IMAGES.find((sample) => sample.id === id);
}
