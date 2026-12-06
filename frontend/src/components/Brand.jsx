import { WandSparkles } from "lucide-react";

function Brand({ compact = false }) {
  return <div className="brand"><div className="brand-mark"><WandSparkles size={19}/></div>{!compact && <span>outreach<span className="brand-accent">.ai</span></span>}</div>;
}

export default Brand;
export { Brand };
