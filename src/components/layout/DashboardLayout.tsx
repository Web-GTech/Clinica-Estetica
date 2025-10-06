import { ReactNode, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/components/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import NotificationsModal from "@/components/NotificationsModal";
import { 
  Activity, 
  Users, 
  Pill, 
  ClipboardList, 
  LogOut,
  Bell,
  Monitor,
  MessageSquare
} from "lucide-react";

interface DashboardLayoutProps {
  children: ReactNode;
  title: string;
}

const DashboardLayout = ({ children, title }: DashboardLayoutProps) => {
  const { userRole, signOut } = useAuth();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetchUnreadCount();
    
    const channel = supabase
      .channel('notifications-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        fetchUnreadCount();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchUnreadCount = async () => {
    const user = await supabase.auth.getUser();
    if (!user.data.user) return;
    
    const { data: userRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.data.user.id)
      .single();

    const { count } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("is_read", false)
      .or(`role.eq.${userRole?.role},user_id.eq.${user.data.user.id}`);

    setUnreadCount(count || 0);
  };

  const navItems = [
    { 
      label: "Recepção", 
      icon: Users, 
      path: "/recepcao",
      roles: ["recepcionista", "doutor"]
    },
    { 
      label: "Medicação", 
      icon: Pill, 
      path: "/medicacao",
      roles: ["medicacao", "doutor"]
    },
    { 
      label: "Sala do Doutor", 
      icon: ClipboardList, 
      path: "/doutor",
      roles: ["doutor"]
    },
    { 
      label: "Chat entre Setores", 
      icon: MessageSquare, 
      path: "/chat",
      roles: ["recepcionista", "medicacao", "doutor"]
    },
  ];

  const availableItems = navItems.filter(item => 
    userRole && item.roles.includes(userRole)
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-[hsl(210,20%,98%)] via-[hsl(210,25%,95%)] to-[hsl(217,91%,97%)]">
      <header className="bg-card/80 backdrop-blur-lg border-b border-border/40 shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-secondary rounded-2xl flex items-center justify-center shadow-lg">
                <Activity className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                  Clínica Estética
                </h1>
                <p className="text-xs text-muted-foreground font-medium">Sistema de Gerenciamento</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={() => navigate("/painel")}
                className="gap-2 rounded-xl hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-all"
              >
                <Monitor className="h-4 w-4" />
                <span className="hidden sm:inline">Painel</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowNotifications(true)}
                className="relative hover:bg-primary/10 rounded-xl transition-all"
              >
                <Bell className="h-5 w-5 text-foreground" />
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs">
                    {unreadCount}
                  </Badge>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={signOut}
                className="gap-2 rounded-xl hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-all"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sair</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-6 py-8">
        <nav className="mb-8 flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
          {availableItems.map((item) => {
            const Icon = item.icon;
            const isActive = window.location.pathname === item.path;
            return (
              <Button
                key={item.path}
                variant={isActive ? "default" : "outline"}
                onClick={() => navigate(item.path)}
                className={`gap-2 transition-all rounded-xl px-6 whitespace-nowrap ${
                  isActive 
                    ? "bg-gradient-to-r from-primary to-secondary shadow-lg shadow-primary/25 text-white" 
                    : "hover:bg-muted border-border/50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Button>
            );
          })}
        </nav>

        <div className="mb-8">
          <h2 className="text-4xl font-bold text-foreground mb-2">{title}</h2>
          <div className="h-1 w-24 bg-gradient-to-r from-primary to-secondary rounded-full"></div>
        </div>

        {children}
      </div>
      
      <NotificationsModal open={showNotifications} onOpenChange={setShowNotifications} />
    </div>
  );
};

export default DashboardLayout;
