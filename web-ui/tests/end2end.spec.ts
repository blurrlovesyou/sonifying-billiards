import { test, expect } from '@playwright/test';

//TO TEST THIS: first run npm run dev in another terminal then npx playwright test in this terminal 

test('Basic polygon creation testing', async ({ page }) => {
  await page.goto('http://localhost:5173/');
  const blankSceneButton = page.locator('#blank_scene');
  await blankSceneButton.click();
  //enter a blank scene and click on new polygon to create one 
  const polygonbtn = page.locator('#newPolygonBtn');
  await polygonbtn.click();
  //open vertex settings 
  const settings = page.locator('#vertex-settings');
  await (settings).click();
  //find vertex inputs
  const vertexX = page.locator('#vertex-input-x');
  const vertexY = page.locator('#vertex-input-y');

  const button = page.locator('#add-vertex-button-coord');

 //add three vertices to create a triangle
  await vertexX.fill('100');
  await vertexY.fill('100');
  await button.click();

  await vertexX.clear();

  

  await vertexX.fill('200');
  await vertexY.fill('100');
  await button.click();

  await vertexX.clear();
  

  await vertexX.fill('100');
  await vertexY.fill('200');
  await button.click();

  await vertexX.clear();
  
  
  

  //ensure the polygon and vertices are created correctly
  const polygon = page.locator('.polygon-list');
  await expect(polygon).toHaveCount(1);

  const vertexList = page.locator('.vertex-list li');
  await expect(vertexList).toHaveCount(3);

});


test('Ball And Angle Testing', async ({ page }) => {
  await page.goto('http://localhost:5173/');
  const blankSceneButton = page.locator('#blank_scene');
  await blankSceneButton.click();
  const polygonbtn = page.locator('#newPolygonBtn');
  await polygonbtn.click();

  const settings = page.locator('#vertex-settings');
  await (settings).click();
  const vertexX = page.locator('#vertex-input-x');
  const vertexY = page.locator('#vertex-input-y');

  const button = page.locator('#add-vertex-button-coord');

 
  await vertexX.fill('1');
  await vertexY.fill('1');
  await button.click();

  await vertexX.clear();

  

  await vertexX.fill('2');
  await vertexY.fill('1');
  await button.click();

  await vertexX.clear();
  

  await vertexX.fill('1');
  await vertexY.fill('2');
  await button.click();

  await vertexX.clear();
  
  
  

  
  const polygon = page.locator('.polygon-list');
  await expect(polygon).toHaveCount(1);

  const vertexList = page.locator('.vertex-list li');
  await expect(vertexList).toHaveCount(3);

  //open ball settings and add a ball
  const ballSettings = page.locator('#ball-settings1');
  await ballSettings.click();

  const ballX = page.locator('#ball-input-x');
  const ballY = page.locator('#ball-input-y');
  const addBallBtn = page.locator('#add-ball-button');

  await ballX.fill('1')
  await ballY.fill('1')
  await addBallBtn.click();

  const ballDirX = page.locator('#ball-input-dir-x');
  const ballDirY = page.locator('#ball-input-dir-y');
  const start = page.locator('#startStopBtn');

  await ballDirX.fill('1');
  await ballDirY.fill('1');
  
  await start.click();
  await page.waitForTimeout(3000);
  //this both ensures that languages are being rendered correctly and also ensures the correctness of our angle calculations, since with a 45 degree angle the ball should be moving diagonally 
  //which means it should reflect back into the angle where it came from and correctly stop producing the word BA
  const lang = page.locator('.console-stream');
  await expect(lang).toContainText('BA');
});