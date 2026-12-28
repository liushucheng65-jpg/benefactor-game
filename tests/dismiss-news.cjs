module.exports=async page=>{
  if(await page.isVisible('#modal.updates[open]'))await page.click('.updates .primary');
};
