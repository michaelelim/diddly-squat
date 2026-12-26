// Bundled family-friendly multiple-choice questions.
// Each question has one correct answer and three wrong answers.
// The host keeps the correct index private and only sends shuffled choices to phones.

import { EXTRA_QUESTIONS } from './questions-extra.js'
import { MORE_QUESTIONS } from './questions-more.js'

const CORE_QUESTIONS = [
  { category: 'Science & Nature', q: 'Which planet is known as the Red Planet?', correct: 'Mars', wrong: ['Venus', 'Jupiter', 'Mercury'] },
  { category: 'Animals', q: 'How many legs does a spider have?', correct: '8', wrong: ['6', '10', '12'] },
  { category: 'Geography', q: 'What is the capital of France?', correct: 'Paris', wrong: ['Lyon', 'Marseille', 'Nice'] },
  { category: 'Animals', q: 'Which animal is known as the King of the Jungle?', correct: 'Lion', wrong: ['Tiger', 'Elephant', 'Gorilla'] },
  { category: 'General Knowledge', q: 'What color do you get by mixing blue and yellow?', correct: 'Green', wrong: ['Purple', 'Orange', 'Brown'] },
  { category: 'General Knowledge', q: 'How many days are in a leap year?', correct: '366', wrong: ['365', '364', '367'] },
  { category: 'Geography', q: 'Which is the largest ocean on Earth?', correct: 'Pacific Ocean', wrong: ['Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean'] },
  { category: 'Food & Drink', q: 'What is the main ingredient in guacamole?', correct: 'Avocado', wrong: ['Tomato', 'Cucumber', 'Pea'] },
  { category: 'Movies, TV & Music', q: 'Which instrument has 88 keys?', correct: 'Piano', wrong: ['Guitar', 'Violin', 'Flute'] },
  { category: 'Science & Nature', q: 'What is the chemical symbol for water?', correct: 'H2O', wrong: ['CO2', 'O2', 'NaCl'] },
  { category: 'Geography', q: 'How many continents are there on Earth?', correct: '7', wrong: ['5', '6', '8'] },
  { category: 'Animals', q: 'Which bird is famous for mimicking human speech?', correct: 'Parrot', wrong: ['Penguin', 'Owl', 'Ostrich'] },
  { category: 'Geography', q: 'What is the tallest mountain above sea level?', correct: 'Mount Everest', wrong: ['K2', 'Mount Kilimanjaro', 'Mont Blanc'] },
  { category: 'Sports', q: 'In which sport would you perform a slam dunk?', correct: 'Basketball', wrong: ['Tennis', 'Golf', 'Cricket'] },
  { category: 'Animals', q: 'What is the largest mammal in the world?', correct: 'Blue whale', wrong: ['African elephant', 'Giraffe', 'Orca'] },
  { category: 'General Knowledge', q: 'How many sides does a hexagon have?', correct: '6', wrong: ['5', '7', '8'] },
  { category: 'General Knowledge', q: 'Which month has 28 or 29 days?', correct: 'February', wrong: ['January', 'March', 'April'] },
  { category: 'Animals', q: 'What do bees make?', correct: 'Honey', wrong: ['Milk', 'Silk', 'Butter'] },
  { category: 'Geography', q: 'Which country is home to the kangaroo?', correct: 'Australia', wrong: ['Austria', 'South Africa', 'Brazil'] },
  { category: 'Science & Nature', q: 'What is the boiling point of water at sea level in Celsius?', correct: '100 degrees', wrong: ['50 degrees', '90 degrees', '120 degrees'] },
  { category: 'General Knowledge', q: 'Which shape has exactly three sides?', correct: 'Triangle', wrong: ['Square', 'Circle', 'Pentagon'] },
  { category: 'Animals', q: 'What is the fastest land animal?', correct: 'Cheetah', wrong: ['Lion', 'Horse', 'Greyhound'] },
  { category: 'Science & Nature', q: 'Which planet is closest to the Sun?', correct: 'Mercury', wrong: ['Venus', 'Earth', 'Mars'] },
  { category: 'Sports', q: 'How many players from one soccer team are on the field at once?', correct: '11', wrong: ['9', '10', '12'] },
  { category: 'Words, Books & Language', q: 'What is the main language spoken in Brazil?', correct: 'Portuguese', wrong: ['Spanish', 'French', 'English'] },
  { category: 'Science & Nature', q: 'Which vitamin is oranges famous for?', correct: 'Vitamin C', wrong: ['Vitamin A', 'Vitamin D', 'Vitamin K'] },
  { category: 'Science & Nature', q: 'What is the freezing point of water in Celsius?', correct: '0 degrees', wrong: ['10 degrees', '-10 degrees', '5 degrees'] },
  { category: 'Science & Nature', q: 'How many colors are in a rainbow?', correct: '7', wrong: ['5', '6', '8'] },
  { category: 'Animals', q: 'Which sea creature has eight arms?', correct: 'Octopus', wrong: ['Squid', 'Jellyfish', 'Starfish'] },
  { category: 'Geography', q: 'What is the capital of Japan?', correct: 'Tokyo', wrong: ['Osaka', 'Kyoto', 'Seoul'] },
  { category: 'Science & Nature', q: 'Which gas do plants take in for photosynthesis?', correct: 'Carbon dioxide', wrong: ['Oxygen', 'Nitrogen', 'Helium'] },
  { category: 'Science & Nature', q: 'What is the hardest natural substance?', correct: 'Diamond', wrong: ['Gold', 'Iron', 'Quartz'] },
  { category: 'General Knowledge', q: 'Which day comes immediately after Wednesday?', correct: 'Thursday', wrong: ['Tuesday', 'Friday', 'Monday'] },
  { category: 'Animals', q: 'What is a baby cat called?', correct: 'Kitten', wrong: ['Puppy', 'Cub', 'Calf'] },
  { category: 'General Knowledge', q: 'How many minutes are in two hours?', correct: '120', wrong: ['90', '100', '150'] },
  { category: 'Geography', q: 'Which continent is Egypt in?', correct: 'Africa', wrong: ['Asia', 'Europe', 'South America'] },
  { category: 'General Knowledge', q: 'Which color do you get by mixing red and white?', correct: 'Pink', wrong: ['Green', 'Purple', 'Brown'] },
  { category: 'Geography', q: 'Which is the largest hot desert in the world?', correct: 'Sahara', wrong: ['Gobi', 'Kalahari', 'Mojave'] },
  { category: 'General Knowledge', q: 'How many wheels does a tricycle have?', correct: '3', wrong: ['2', '4', '5'] },
  { category: 'Science & Nature', q: 'Which organ pumps blood around the body?', correct: 'Heart', wrong: ['Lungs', 'Liver', 'Brain'] }
]

export const QUESTIONS = [...CORE_QUESTIONS, ...EXTRA_QUESTIONS, ...MORE_QUESTIONS]
