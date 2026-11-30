import RegisterForm from "@/components/RegisterForm";
import AnimeFigure from "@/components/AnimeFigure";

const Register = () => {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main className="flex flex-1">
        <div className="flex w-full items-center justify-center px-6 py-12 md:w-1/2 md:py-16">
          <RegisterForm />
        </div>
        {/* Right: 3D Figure (desktop only) */}
        <div className="relative hidden items-center justify-center overflow-hidden md:flex md:w-1/2">
          <AnimeFigure />
        </div>
      </main>
    </div>
  );
};

export default Register;
