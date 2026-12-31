import { describe,expect,it,vi } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { frameFor, refitOffset } from "@/lib/models/fit-viewer";
import { restoreGalleryFocus } from "@/components/gallery/GalleryBrowser";

describe("Interactive product framing", () => {
  it.each([
    [65, 5, 30], [60, 72, 54], [130, 14, 196], [20, 160, 22], [75, 75, 75],
  ])("fits a %d × %d × %d model after changing orientation", (x, y, z) => {
    const size = new Vector3(x,y,z);
    const radius = size.length()/2;
    const direction = y < .3 * Math.max(x,z) ? new Vector3(.55,1.15,.85) : new Vector3(.68,.38,1);
    const distance = frameFor(size,direction,32,radius*3.35);
    const offset = direction.clone().setLength(distance(738/430));
    let last = offset.length();
    for (const [width, height] of [[738,430],[298,430],[718,170],[368,430]]) {
      const camera = new PerspectiveCamera(32, width/height, radius/100, radius*60);
      const fit = distance(camera.aspect);
      refitOffset(offset,last,fit,radius);
      expect(offset.length()).toBeCloseTo(fit);
      camera.position.copy(offset);camera.lookAt(0,0,0);camera.updateMatrixWorld();
      for (const a of [-.5,.5]) for (const b of [-.5,.5]) for (const c of [-.5,.5]) {
        const point = new Vector3(a*x,b*y,c*z).project(camera);
        expect(Math.abs(point.x)).toBeLessThan(.931);
        expect(Math.abs(point.y)).toBeLessThan(.931);
      }
      last = fit;
    }
  });
  it("keeps the angle and user zoom on resize and stays within the orbit limits", () => {
    const ray = new Vector3(.5,.2,-.3).normalize();
    const offset = ray.clone().multiplyScalar(3.2);
    refitOffset(offset,4,6,1);
    expect(offset.length()).toBeCloseTo(4.8);
    expect(offset.clone().normalize().dot(ray)).toBeCloseTo(1);
    refitOffset(offset,6,4,1);
    expect(offset.length()).toBeCloseTo(3.2);
    refitOffset(offset,2,9,1);
    expect(offset.length()).toBeCloseTo(8);
    refitOffset(offset,8,1,1);
    expect(offset.length()).toBeCloseTo(1.25);
  });
  it("returns focus to the exact item without moving a visible product", () => {
    const focus = vi.fn(), scrollIntoView = vi.fn();
    const card = {focus,scrollIntoView,getBoundingClientRect:()=>({top:80,bottom:300})};
    const lookup = vi.fn().mockReturnValue(card);
    restoreGalleryFocus("m5stack-stopwatch",lookup,740);
    expect(lookup).toHaveBeenCalledWith("view=m5stack-stopwatch");
    expect(focus).toHaveBeenCalledWith({preventScroll:true});
    expect(scrollIntoView).not.toHaveBeenCalled();
    card.getBoundingClientRect=()=>({top:860,bottom:1150});
    restoreGalleryFocus("m5stack-stopwatch",lookup,740);
    expect(scrollIntoView).toHaveBeenCalledOnce();
    lookup.mockReturnValue(null);
    restoreGalleryFocus("unknown",lookup,740);
    expect(focus).toHaveBeenCalledTimes(2);
  });
  it("keeps the visitor's search when a shared product is filtered out", () => {
    const heading = {focus:vi.fn(), scrollIntoView:vi.fn(),getBoundingClientRect:()=>({top:-300,bottom:-260})};
    const lookup = vi.fn().mockReturnValueOnce(null).mockReturnValue(heading);
    restoreGalleryFocus("m5stack-cores3",lookup,780);
    expect(lookup).toHaveBeenLastCalledWith("gallery-heading");
    expect(heading.focus).toHaveBeenCalledOnce();
    expect(heading.scrollIntoView).toHaveBeenCalledOnce();
  });
});
