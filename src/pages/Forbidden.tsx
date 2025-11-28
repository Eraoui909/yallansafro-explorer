import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const Forbidden = () => {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-6">
        <h1 className="text-3xl font-bold">403 - Forbidden</h1>
        <p className="text-muted-foreground">
          You are authenticated but do not have sufficient privileges to access this page.
        </p>
        <div className="flex justify-center gap-3">
          <Button asChild variant="default">
            <Link to="/">Go Home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/login">Switch Account</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Forbidden;
